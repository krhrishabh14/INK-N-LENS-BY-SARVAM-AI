"""Credits and audio-file safety. No Sarvam calls are made."""
import hashlib
import hmac
from concurrent.futures import ThreadPoolExecutor
import json
import os
import tempfile

_tmp = tempfile.mkdtemp()
os.environ["AUTH_DB_PATH"] = os.path.join(_tmp, "users.db")
os.environ["BILLING_DB_PATH"] = os.path.join(_tmp, "billing.db")
os.environ["AUTH_SECRET"] = "test-secret"
os.environ["DATABASE_URL"] = os.getenv("TEST_DATABASE_URL", "")  # CI runs this file on Postgres too
os.environ["AUTH_REQUIRED"] = "true"
os.environ["FREE_CREDITS"] = "100"
os.environ["RAZORPAY_WEBHOOK_SECRET"] = "whsec"

import pytest
from fastapi import HTTPException
from fastapi.testclient import TestClient

from sarvamai.core.api_error import ApiError

import auth
import billing
import main
import sarvam_adapters


class FailingSarvam:
    async def reimagine_story(self, *args, **kwargs):
        raise ValueError("no usable story")

    async def aclose(self):
        pass


@pytest.fixture()
def client():
    with TestClient(main.app) as test_client:
        yield test_client


def signup(client, email):
    res = client.post("/auth/signup", json={"name": "A", "identifier": email, "password": "password123"})
    return {"Authorization": f"Bearer {res.json()['token']}"}


def test_protected_route_needs_login(client):
    assert client.post("/process", data={"text": "hi"}).status_code == 401


def test_failed_story_is_refunded(client, monkeypatch):
    monkeypatch.setattr(main, "_sarvam_instance", FailingSarvam())
    headers = signup(client, "refund@example.com")
    assert client.post("/process", data={"text": "hi"}, headers=headers).status_code == 422
    assert client.get("/billing/wallet", headers=headers).json()["credits"] == 100


def test_repeated_key_is_rejected(client):
    billing.init_billing_db()
    assert billing.reserve_credits("u1", 4, "process", "k") == 96
    with pytest.raises(HTTPException) as err:
        billing.reserve_credits("u1", 4, "process", "k")
    assert err.value.status_code == 409
    assert billing.reserve_credits("u2", 4, "process", "k") == 96


def test_parallel_requests_cannot_overdraw(client):
    def spend(_):
        try:
            return billing.reserve_credits("racer", 30, "process")
        except HTTPException as exc:
            return exc.status_code

    with ThreadPoolExecutor(8) as pool:
        results = list(pool.map(spend, range(8)))
    assert results.count(402) == 5
    assert billing.ensure_wallet("racer") == 10


def test_empty_wallet_refills_next_day(client, monkeypatch):
    billing.reserve_credits("u3", 100, "process")
    with pytest.raises(HTTPException) as err:
        billing.reserve_credits("u3", 4, "process")
    assert err.value.status_code == 402
    monkeypatch.setattr(billing.time, "strftime", lambda *args: "2099-01-01")
    assert billing.ensure_wallet("u3") == 100


def test_audio_names_never_repeat():
    first = main._sanitize_audio_filename("../../story.wav")
    assert first != main._sanitize_audio_filename("../../story.wav")
    assert "/" not in first and first.endswith(".wav")


def test_paid_order_credits_once_and_checks_amount(client):
    def send(order_id, paid):
        order = {"id": order_id, "amount_paid": paid, "notes": {"user_id": "payer", "pack_id": "family_199"}}
        body = json.dumps({"event": "order.paid", "payload": {"order": {"entity": order}}}).encode()
        sig = hmac.new(b"whsec", body, hashlib.sha256).hexdigest()
        return client.post("/billing/razorpay/webhook", content=body, headers={"X-Razorpay-Signature": sig})

    assert send("order_1", 19900).status_code == 200
    send("order_1", 19900)
    send("order_2", 4900)  # paid less than the plan costs
    assert billing.ensure_wallet("payer") == 950


def test_unsigned_webhook_is_rejected(client):
    assert client.post("/billing/razorpay/webhook", content=b"{}").status_code == 401


def test_epic_needs_a_plan(client, monkeypatch):
    monkeypatch.setattr(main, "_sarvam_instance", FailingSarvam())
    monkeypatch.delenv("EPIC_FREE", raising=False)
    headers = signup(client, "epic@example.com")
    data = {"text": "hi", "length": "epic"}
    assert client.post("/process", data=data, headers=headers).status_code == 403
    user_id = client.get("/auth/me", headers=headers).json()["user"]["id"]
    billing.credit_wallet(user_id, 150, "razorpay:starter_49")
    # Past the plan check; the stand-in model then fails.
    assert client.post("/process", data=data, headers=headers).status_code == 422


def test_deleting_an_account_needs_the_password_and_removes_everything(client):
    headers = signup(client, "leaver@example.com")
    user_id = client.get("/auth/me", headers=headers).json()["user"]["id"]
    billing.credit_wallet(user_id, 150, "razorpay:starter_49", "rzp:leaver")
    client.post("/reports", json={"kind": "story", "reason": "other", "content": "x"}, headers=headers)

    assert client.post("/auth/delete", json={}).status_code == 401
    assert client.post("/auth/delete", json={"password": "wrong"}, headers=headers).status_code == 403
    assert client.post("/auth/delete", json={"password": "password123"}, headers=headers).status_code == 200

    assert client.get("/auth/me", headers=headers).status_code == 401
    assert client.post("/auth/login", json={"identifier": "leaver@example.com", "password": "password123"}).status_code == 401
    with billing._db() as run:
        for table in ("wallets", "refills", "ledger"):
            assert run(f"SELECT 1 FROM {table} WHERE user_id = ?", (user_id,)) is None
        assert run("SELECT user_id FROM ledger WHERE idempotency_key = ?", ("rzp:leaver",))[0] == "deleted"
    with auth.db() as run:
        assert run("SELECT 1 FROM reports WHERE user_id = ?", (user_id,)) is None
    signup(client, "leaver@example.com")["Authorization"]  # the address is free again


def test_google_account_is_deleted_without_a_password(client, monkeypatch):
    monkeypatch.setattr(auth, "verify_google", lambda _: {"email": "g@example.com", "name": "G"})
    session = client.post("/auth/google", json={"credential": "x"}).json()
    assert session["user"]["has_password"] is False
    headers = {"Authorization": f"Bearer {session['token']}"}
    assert client.post("/auth/delete", json={}, headers=headers).status_code == 200


def test_reports_need_login_and_are_stored(client):
    report = {"kind": "story", "reason": "offensive", "content": "bad text"}
    assert client.post("/reports", json=report).status_code == 401
    assert client.post("/reports", json=report, headers=signup(client, "rep@example.com")).status_code == 200
    with auth.db() as run:
        assert run("SELECT reason FROM reports WHERE content = ?", ("bad text",))[0] == "offensive"


def test_android_app_cannot_buy(client):
    headers = {**signup(client, "app@example.com"), "User-Agent": "Mozilla/5.0 InkNLensAndroid"}
    assert client.post("/billing/razorpay/order", json={"pack_id": "starter_49"}, headers=headers).status_code == 403


def test_rejected_server_key_does_not_sign_the_reader_out(client, monkeypatch):
    def rejected():
        raise ApiError(status_code=401, body="bad key")

    monkeypatch.setattr(sarvam_adapters, "client", rejected)
    headers = signup(client, "key@example.com")
    assert client.post("/sarvam/detect", json={"text": "hi"}, headers=headers).status_code == 502


def test_dubbing_needs_consent(client):
    headers = signup(client, "dub@example.com")
    assert client.post("/sarvam/dubbing", files={"file": ("a.mp3", b"x")}, headers=headers).status_code == 400
