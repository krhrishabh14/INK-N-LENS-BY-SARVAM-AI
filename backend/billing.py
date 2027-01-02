from __future__ import annotations

from contextlib import contextmanager
import hashlib
import hmac
import json
import os
import time
from pathlib import Path
from typing import Any, Optional

from fastapi import APIRouter, Header, HTTPException, Request
from fastapi.concurrency import run_in_threadpool
from pydantic import BaseModel, Field

try:
    from backend import auth
except ModuleNotFoundError:
    import auth

DB_PATH = Path(os.getenv("BILLING_DB_PATH", Path(__file__).resolve().parent / "data" / "billing.db"))
RAZORPAY_KEY_ID = os.getenv("RAZORPAY_KEY_ID", "")
RAZORPAY_KEY_SECRET = os.getenv("RAZORPAY_KEY_SECRET", "")
RAZORPAY_WEBHOOK_SECRET = os.getenv("RAZORPAY_WEBHOOK_SECRET", "")

# INR packs for all-age B2C in India (credits = metered work units)
PACKS: dict[str, dict[str, Any]] = {
    "starter_49": {"amount_inr": 49, "credits": 150, "label": "Starter"},
    "reader_99": {"amount_inr": 99, "credits": 360, "label": "Reader"},
    "family_199": {"amount_inr": 199, "credits": 850, "label": "Family"},
}

# Free allowance: each account is topped back up to this once a day (UTC).
FREE_CREDITS = int(os.getenv("FREE_CREDITS", "30"))

router = APIRouter(prefix="/billing", tags=["billing"])


_ready: set[str] = set()


@contextmanager
def _db():
    """Balances live next to the accounts: in Postgres when DATABASE_URL is set, otherwise in SQLite."""
    target = auth._database_url() or str(DB_PATH)
    if target not in _ready:
        init_billing_db()
        _ready.add(target)
    with auth.connect(DB_PATH) as run:
        yield run


def init_billing_db() -> None:
    row_id = "BIGSERIAL PRIMARY KEY" if auth._database_url() else "INTEGER PRIMARY KEY AUTOINCREMENT"
    with auth.connect(DB_PATH) as run:
        run(
            "CREATE TABLE IF NOT EXISTS wallets (user_id TEXT PRIMARY KEY, credits INTEGER NOT NULL, "
            "updated_at DOUBLE PRECISION NOT NULL)"
        )
        run("CREATE TABLE IF NOT EXISTS refills (user_id TEXT NOT NULL, day TEXT NOT NULL, PRIMARY KEY (user_id, day))")
        run(
            f"CREATE TABLE IF NOT EXISTS ledger (id {row_id}, user_id TEXT NOT NULL, delta INTEGER NOT NULL, "
            "reason TEXT NOT NULL, idempotency_key TEXT UNIQUE, created_at DOUBLE PRECISION NOT NULL)"
        )


def get_user_id(request: Request) -> str:
    # Adjust this if auth.require_auth stores user info under a different attribute/dict key.
    user = getattr(request.state, "user", None)
    if isinstance(user, dict) and user.get("id"):
        return str(user["id"])
    if hasattr(user, "id") and getattr(user, "id"):
        return str(user.id)
    raise HTTPException(status_code=401, detail="Authentication required for billing.")


def _top_up(run, user_id: str) -> int:
    """Create the wallet, raise it to the free allowance once per day, and return the balance."""
    now = time.time()
    run(
        "INSERT INTO wallets (user_id, credits, updated_at) VALUES (?, ?, ?) ON CONFLICT DO NOTHING",
        (user_id, FREE_CREDITS, now),
    )
    day = time.strftime("%Y-%m-%d", time.gmtime())
    if run("INSERT INTO refills (user_id, day) VALUES (?, ?) ON CONFLICT DO NOTHING RETURNING day", (user_id, day)):
        run(
            "UPDATE wallets SET credits = ?, updated_at = ? WHERE user_id = ? AND credits < ?",
            (FREE_CREDITS, now, user_id, FREE_CREDITS),
        )
    return int(run("SELECT credits FROM wallets WHERE user_id = ?", (user_id,))[0])


def _record(run, user_id: str, delta: int, reason: str, key: Optional[str]) -> bool:
    """Add a ledger line. False means this key was already used."""
    return bool(
        run(
            "INSERT INTO ledger (user_id, delta, reason, idempotency_key, created_at) VALUES (?, ?, ?, ?, ?) "
            "ON CONFLICT DO NOTHING RETURNING user_id",
            (user_id, delta, reason, key, time.time()),
        )
    )


def ensure_wallet(user_id: str) -> int:
    with _db() as run:
        return _top_up(run, user_id)


def has_plan(user_id: str) -> bool:
    """True if the user paid for any plan in the last 30 days."""
    with _db() as run:
        row = run(
            "SELECT 1 FROM ledger WHERE user_id = ? AND reason LIKE ? AND created_at > ?",
            (user_id, "razorpay:%", time.time() - 30 * 24 * 60 * 60),
        )
        return row is not None


def epic_unlocked(user_id: str) -> bool:
    # EPIC_FREE=true opens Epic to everyone, for demos while payments are off.
    return os.getenv("EPIC_FREE", "").strip().lower() == "true" or has_plan(user_id)


def reserve_credits(user_id: str, amount: int, reason: str, idempotency_key: Optional[str] = None) -> int:
    if amount <= 0:
        return ensure_wallet(user_id)
    # Keys are scoped to the user so one account cannot collide with another's.
    key = f"{user_id}:{idempotency_key}" if idempotency_key else None
    # An error raised in here undoes the whole block, so a refused request records nothing.
    with _db() as run:
        balance = _top_up(run, user_id)
        # A repeated key must not run the paid work again for free.
        if not _record(run, user_id, -amount, reason, key):
            raise HTTPException(status_code=409, detail="This request was already submitted.")
        # One statement checks and spends, so two requests at once cannot overdraw the wallet.
        left = run(
            "UPDATE wallets SET credits = credits - ?, updated_at = ? WHERE user_id = ? AND credits >= ? RETURNING credits",
            (amount, time.time(), user_id, amount),
        )
        if not left:
            raise HTTPException(
                status_code=402,
                detail={
                    "code": "INSUFFICIENT_CREDITS",
                    "required_credits": amount,
                    "balance": balance,
                    "currency": "INR",
                    "packs": PACKS,
                },
            )
        return int(left[0])


def credit_wallet(user_id: str, amount: int, reason: str, idempotency_key: Optional[str] = None) -> int:
    with _db() as run:
        balance = _top_up(run, user_id)
        if not _record(run, user_id, amount, reason, idempotency_key):
            return balance
        row = run(
            "UPDATE wallets SET credits = credits + ?, updated_at = ? WHERE user_id = ? RETURNING credits",
            (amount, time.time(), user_id),
        )
        return int(row[0])


def forget_user(user_id: str) -> None:
    """Delete a user's balance and usage. Payment lines stay for the accounts, no longer tied to anyone."""
    with _db() as run:
        run("UPDATE ledger SET user_id = 'deleted' WHERE user_id = ? AND reason LIKE ?", (user_id, "razorpay:%"))
        for table in ("ledger", "refills", "wallets"):
            run(f"DELETE FROM {table} WHERE user_id = ?", (user_id,))


class CreateOrderRequest(BaseModel):
    pack_id: str = Field(...)


@router.get("/wallet")
def wallet_summary(request: Request) -> dict[str, Any]:
    user_id = get_user_id(request)
    return {
        "currency": "INR",
        "credits": ensure_wallet(user_id),
        "free_daily": FREE_CREDITS,
        "epic_unlocked": epic_unlocked(user_id),
        "payments_enabled": bool(RAZORPAY_KEY_ID and RAZORPAY_KEY_SECRET and RAZORPAY_WEBHOOK_SECRET),
        "packs": PACKS,
    }


@router.post("/razorpay/order")
async def create_razorpay_order(req: CreateOrderRequest, request: Request) -> dict[str, Any]:
    user_id = get_user_id(request)
    # Google Play allows selling digital goods in an Android app only through its own billing.
    if "InkNLensAndroid" in request.headers.get("user-agent", ""):
        raise HTTPException(status_code=403, detail="Purchases are not available in the Android app.")
    pack = PACKS.get(req.pack_id)
    if not pack:
        raise HTTPException(status_code=400, detail="Invalid credit pack.")
    if not RAZORPAY_KEY_ID or not RAZORPAY_KEY_SECRET or not RAZORPAY_WEBHOOK_SECRET:
        raise HTTPException(status_code=503, detail="Razorpay is not configured.")

    import httpx

    payload = {
        "amount": pack["amount_inr"] * 100,  # paise
        "currency": "INR",
        "receipt": f"ink_{user_id[:12]}_{uuid_suffix()}",
        "notes": {"user_id": user_id, "pack_id": req.pack_id, "credits": str(pack["credits"])},
    }
    try:
        async with httpx.AsyncClient(timeout=10.0) as client:
            resp = await client.post(
                "https://api.razorpay.com/v1/orders",
                auth=(RAZORPAY_KEY_ID, RAZORPAY_KEY_SECRET),
                json=payload,
            )
            resp.raise_for_status()
            order = resp.json()
    except (httpx.HTTPError, ValueError) as exc:
        raise HTTPException(status_code=502, detail="Could not start the payment. Please try again.") from exc

    return {"key_id": RAZORPAY_KEY_ID, "order": order, "pack": pack}


def uuid_suffix() -> str:
    import uuid
    return uuid.uuid4().hex[:10]


@router.post("/razorpay/webhook")
async def razorpay_webhook(
    request: Request,
    x_razorpay_signature: Optional[str] = Header(default=None),
) -> dict[str, Any]:
    raw_body = await request.body()
    if not RAZORPAY_WEBHOOK_SECRET or not x_razorpay_signature:
        raise HTTPException(status_code=401, detail="Missing webhook signature.")

    expected = hmac.new(
        RAZORPAY_WEBHOOK_SECRET.encode("utf-8"),
        raw_body,
        hashlib.sha256,
    ).hexdigest()
    if not hmac.compare_digest(expected, x_razorpay_signature):
        raise HTTPException(status_code=401, detail="Invalid webhook signature.")

    event = json.loads(raw_body.decode("utf-8"))

    # Only order.paid is trusted: its notes were set by this server when it created
    # the order, unlike payment notes, which the browser can choose.
    if event.get("event") == "order.paid":
        order = event.get("payload", {}).get("order", {}).get("entity", {})
        notes = order.get("notes") or {}
        user_id = notes.get("user_id")
        pack = PACKS.get(notes.get("pack_id"))
        if user_id and pack and order.get("id") and order.get("amount_paid") == pack["amount_inr"] * 100:
            # Keyed on the order, so webhook retries never credit twice.
            await run_in_threadpool(
                credit_wallet, user_id, pack["credits"], f"razorpay:{notes['pack_id']}", f"rzp:{order['id']}"
            )

    return {"status": "ok"}
