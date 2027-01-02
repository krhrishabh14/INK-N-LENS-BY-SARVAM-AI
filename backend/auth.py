"""Accounts: email or phone with password, Google sign-in, and signed session tokens."""
from __future__ import annotations

import base64
from contextlib import contextmanager
import hashlib
import hmac
import json
import logging
import os
from pathlib import Path
import re
import secrets
import sqlite3
import threading
import time
import uuid

from fastapi import APIRouter, HTTPException, Request
from fastapi.concurrency import run_in_threadpool
from fastapi.responses import JSONResponse
import httpx
from pydantic import BaseModel, Field

logger = logging.getLogger(__name__)
router = APIRouter(prefix="/auth", tags=["auth"])

TOKEN_TTL = 7 * 24 * 60 * 60
WINDOW = 15 * 60
MAX_FAILED_LOGINS = 5
MAX_SIGNUPS_PER_IP = 20
EMAIL_RE = re.compile(r"^[^@\s]+@[^@\s]+\.[^@\s]+$")
PUBLIC_PATHS = {
    "/",
    "/health",
    "/docs",
    "/redoc",
    "/openapi.json",
    "/favicon.ico",
    "/billing/razorpay/webhook",
}

_secret = os.getenv("AUTH_SECRET", "").strip().encode()
if not _secret:
    _secret = secrets.token_bytes(32)
    logger.warning("AUTH_SECRET is not set: everyone is signed out whenever the server restarts.")

_hits: dict[str, list[float]] = {}
_lock = threading.Lock()


def auth_required() -> bool:
    return os.getenv("AUTH_REQUIRED", "true").strip().lower() not in {"0", "false", "no"}


# ---------------------------------------------------------------- storage
def _database_url() -> str:
    return os.getenv("DATABASE_URL", "").strip()


@contextmanager
def connect(sqlite_path: str | os.PathLike):
    """Yields run(sql, params) -> first row or None. Commits on success, rolls back on an error.

    Uses Postgres when DATABASE_URL is set, and the given SQLite file otherwise."""
    url = _database_url()
    if url:
        import psycopg

        conn = psycopg.connect(url, connect_timeout=10)
        mark = "%s"
    else:
        path = Path(sqlite_path)
        path.parent.mkdir(parents=True, exist_ok=True)
        conn = sqlite3.connect(path, timeout=10)
        mark = "?"

    def run(sql: str, params: tuple = ()):
        cursor = conn.execute(sql.replace("?", mark), params)
        return next(iter(cursor.fetchall()), None) if cursor.description else None

    try:
        yield run
        conn.commit()
    finally:
        conn.close()


def _db():
    return connect(os.getenv("AUTH_DB_PATH") or Path(__file__).resolve().parent / "data" / "users.db")


_ready: set[str] = set()


@contextmanager
def db():
    target = _database_url() or os.getenv("AUTH_DB_PATH", "")
    if target not in _ready:
        with _db() as run:
            run(
                "CREATE TABLE IF NOT EXISTS users (id TEXT PRIMARY KEY, email TEXT UNIQUE, phone TEXT UNIQUE, "
                "password_hash TEXT, name TEXT NOT NULL, token_version INTEGER NOT NULL DEFAULT 0)"
            )
            run(
                "CREATE TABLE IF NOT EXISTS reports (id TEXT PRIMARY KEY, user_id TEXT NOT NULL, kind TEXT NOT NULL, "
                "reason TEXT NOT NULL, content TEXT NOT NULL, created_at DOUBLE PRECISION NOT NULL)"
            )
        _ready.add(target)
    with _db() as run:
        yield run


# ---------------------------------------------------------------- helpers
def normalize_identifier(value: str) -> tuple[str, str]:
    """Returns ("email", address) or ("phone", +E164 number)."""
    value = value.strip()
    if "@" in value:
        if not EMAIL_RE.match(value):
            raise HTTPException(400, "Enter a valid email address.")
        return "email", value.lower()
    digits = re.sub(r"[\s().-]", "", value)
    if re.fullmatch(r"[6-9]\d{9}", digits):  # bare Indian mobile number
        digits = "+91" + digits
    if not re.fullmatch(r"\+[1-9]\d{7,14}", digits):
        raise HTTPException(400, "Enter an email address, or a phone number with its country code.")
    return "phone", digits


def hash_password(password: str, salt: bytes | None = None) -> str:
    salt = salt or secrets.token_bytes(16)
    digest = hashlib.scrypt(password.encode(), salt=salt, n=2**14, r=8, p=1)
    return f"{salt.hex()}${digest.hex()}"


def verify_password(password: str, stored: str) -> bool:
    salt = bytes.fromhex(stored.split("$", 1)[0])
    return hmac.compare_digest(hash_password(password, salt), stored)


_DUMMY_HASH = hash_password(secrets.token_hex(8))


def _b64(data: bytes) -> str:
    return base64.urlsafe_b64encode(data).decode().rstrip("=")


def make_token(user_id: str, version: int) -> str:
    body = _b64(json.dumps({"u": user_id, "v": version, "e": int(time.time()) + TOKEN_TTL}).encode())
    return f"{body}.{_b64(hmac.new(_secret, body.encode(), hashlib.sha256).digest())}"


def read_token(token: str) -> dict | None:
    try:
        body, signature = token.split(".")
        expected = _b64(hmac.new(_secret, body.encode(), hashlib.sha256).digest())
        if not hmac.compare_digest(signature.encode(), expected.encode()):
            return None
        data = json.loads(base64.urlsafe_b64decode(body + "=" * (-len(body) % 4)))
        return data if data["e"] > time.time() else None
    except (ValueError, KeyError, TypeError):
        return None


def current_user(header: str) -> dict | None:
    scheme, _, token = header.partition(" ")
    data = read_token(token) if scheme.lower() == "bearer" else None
    if not data:
        return None
    with db() as run:
        row = run("SELECT id, name, email, phone, token_version, password_hash FROM users WHERE id = ?", (data["u"],))
    if not row or row[4] != data["v"]:
        return None
    return {"id": row[0], "name": row[1], "email": row[2], "phone": row[3], "has_password": bool(row[5])}


def _recent(key: str) -> list[float]:
    now = time.time()
    if len(_hits) > 5000:  # drop expired keys so memory stays bounded
        for old in [k for k, v in _hits.items() if not v or now - v[-1] > 3600]:
            del _hits[old]
    return _hits.setdefault(key, [])


def over_limit(key: str, limit: int, window: int = WINDOW, record: bool = True) -> bool:
    with _lock:
        hits = _recent(key)
        hits[:] = [t for t in hits if time.time() - t < window]
        if len(hits) >= limit:
            return True
        if record:
            hits.append(time.time())
        return False


def _session(user_id: str, version: int, name: str, email: str | None, phone: str | None, has_password: bool) -> dict:
    return {
        "token": make_token(user_id, version),
        "user": {"id": user_id, "name": name, "email": email, "phone": phone, "has_password": has_password},
    }


async def require_auth(request: Request, call_next):
    """Every route that can spend Sarvam credits needs a signed-in user."""
    path = request.url.path
    public = path in PUBLIC_PATHS or path.startswith(("/auth/", "/audio/"))
    if request.method == "OPTIONS" or public or not auth_required():
        return await call_next(request)
    try:
        user = await run_in_threadpool(current_user, request.headers.get("authorization", ""))
    except Exception:
        logger.exception("Account database is unavailable")
        return JSONResponse({"detail": "The account database is unavailable."}, status_code=503)
    if not user:
        return JSONResponse({"detail": "Please sign in to continue."}, status_code=401)
    limit = int(os.getenv("USER_HOURLY_LIMIT", "120"))
    if request.method == "POST" and over_limit(f"use:{user['id']}", limit, 3600):
        return JSONResponse({"detail": "Hourly usage limit reached. Please try again later."}, status_code=429)
    request.state.user = user
    return await call_next(request)


# ---------------------------------------------------------------- routes
class SignupRequest(BaseModel):
    name: str = Field(..., min_length=1, max_length=80)
    identifier: str = Field(..., max_length=254)
    password: str = Field(..., min_length=8, max_length=128)


class LoginRequest(BaseModel):
    identifier: str = Field(..., max_length=254)
    password: str = Field(..., max_length=128)


class GoogleRequest(BaseModel):
    credential: str = Field(..., max_length=4096)


@router.get("/config")
def config():
    return {"required": auth_required(), "google_client_id": os.getenv("GOOGLE_CLIENT_ID", "").strip()}


@router.post("/signup")
def signup(body: SignupRequest, request: Request):
    kind, identifier = normalize_identifier(body.identifier)
    name = body.name.strip()
    if not name:
        raise HTTPException(400, "Enter your name.")
    # The last X-Forwarded-For entry is the one added by the hosting proxy.
    forwarded = request.headers.get("x-forwarded-for", "").split(",")[-1].strip()
    ip = forwarded or (request.client.host if request.client else "unknown")
    if over_limit(f"signup:{ip}", MAX_SIGNUPS_PER_IP):
        raise HTTPException(429, "Too many sign-ups. Please try again later.")
    user_id = uuid.uuid4().hex
    with db() as run:
        created = run(
            f"INSERT INTO users (id, {kind}, password_hash, name) VALUES (?, ?, ?, ?) "
            "ON CONFLICT DO NOTHING RETURNING id",
            (user_id, identifier, hash_password(body.password), name),
        )
    if not created:
        raise HTTPException(409, "An account already exists for this. Please sign in.")
    email, phone = (identifier, None) if kind == "email" else (None, identifier)
    return _session(user_id, 0, name, email, phone, True)


@router.post("/login")
def login(body: LoginRequest):
    kind, identifier = normalize_identifier(body.identifier)
    key = f"login:{identifier}"
    if over_limit(key, MAX_FAILED_LOGINS, record=False):
        raise HTTPException(429, "Too many failed attempts. Try again in 15 minutes.")
    with db() as run:
        row = run(f"SELECT id, password_hash, name, email, phone, token_version FROM users WHERE {kind} = ?", (identifier,))
    # Hash even for unknown accounts so timing does not reveal who is registered.
    ok = verify_password(body.password, (row and row[1]) or _DUMMY_HASH)
    if not (row and row[1] and ok):
        over_limit(key, MAX_FAILED_LOGINS)
        raise HTTPException(401, "Incorrect email/phone or password.")
    _hits.pop(key, None)
    return _session(row[0], row[5], row[2], row[3], row[4], True)


def verify_google(credential: str) -> dict:
    client_id = os.getenv("GOOGLE_CLIENT_ID", "").strip()
    if not client_id:
        raise HTTPException(503, "Google sign-in is not configured.")
    try:
        res = httpx.get("https://oauth2.googleapis.com/tokeninfo", params={"id_token": credential}, timeout=15)
        info = res.json() if res.status_code == 200 else {}
    except (httpx.HTTPError, ValueError) as exc:
        raise HTTPException(502, "Could not reach Google. Please try again.") from exc
    valid = (
        info.get("aud") == client_id
        and info.get("iss") in {"accounts.google.com", "https://accounts.google.com"}
        and str(info.get("email_verified")).lower() == "true"
        and info.get("email")
        and int(info.get("exp", 0)) > time.time()
    )
    if not valid:
        raise HTTPException(401, "Google sign-in failed. Please try again.")
    return info


@router.post("/google")
def google_login(body: GoogleRequest):
    info = verify_google(body.credential)
    email = info["email"].lower()
    with db() as run:
        row = run("SELECT id, name, password_hash, token_version, phone FROM users WHERE email = ?", (email,))
        if not row:
            row = (uuid.uuid4().hex, info.get("name") or email.split("@")[0], None, 0, None)
            run("INSERT INTO users (id, email, name) VALUES (?, ?, ?)", (row[0], email, row[1]))
        elif row[2]:
            # Password sign-ups never proved they own the address; Google just did.
            # Remove that password and end its sessions so nobody can squat on it.
            run("UPDATE users SET password_hash = NULL, token_version = token_version + 1 WHERE id = ?", (row[0],))
            row = (row[0], row[1], None, row[3] + 1, row[4])
    return _session(row[0], row[3], row[1], email, row[4], False)


@router.get("/me")
def me(request: Request):
    user = current_user(request.headers.get("authorization", ""))
    if not user:
        raise HTTPException(401, "Please sign in to continue.")
    return {"user": user}
