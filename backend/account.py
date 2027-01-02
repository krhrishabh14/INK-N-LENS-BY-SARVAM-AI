"""Deleting an account, and reporting AI output. Google Play requires both inside the app."""
from __future__ import annotations

import logging
import time
from typing import Literal
import uuid

from fastapi import APIRouter, HTTPException, Request
from pydantic import BaseModel, Field

try:
    from backend import auth, billing
except ModuleNotFoundError:
    import auth, billing

logger = logging.getLogger(__name__)
router = APIRouter(tags=["account"])


class DeleteRequest(BaseModel):
    password: str = Field(default="", max_length=128)


@router.post("/auth/delete")
def delete_account(body: DeleteRequest, request: Request):
    user = auth.current_user(request.headers.get("authorization", ""))
    if not user:
        raise HTTPException(401, "Please sign in to continue.")
    if user["has_password"]:
        key = f"delete:{user['id']}"
        if auth.over_limit(key, auth.MAX_FAILED_LOGINS, record=False):
            raise HTTPException(429, "Too many failed attempts. Try again in 15 minutes.")
        with auth.db() as run:
            stored = run("SELECT password_hash FROM users WHERE id = ?", (user["id"],))
        if not (stored and stored[0] and auth.verify_password(body.password, stored[0])):
            auth.over_limit(key, auth.MAX_FAILED_LOGINS)
            raise HTTPException(403, "That password is not correct.")
    # The account goes last, so a failure part-way leaves it in place to try again.
    billing.forget_user(user["id"])
    with auth.db() as run:
        run("DELETE FROM reports WHERE user_id = ?", (user["id"],))
        run("DELETE FROM users WHERE id = ?", (user["id"],))
    return {"status": "deleted"}


class ReportRequest(BaseModel):
    kind: str = Field(..., min_length=1, max_length=40)
    reason: Literal["offensive", "sexual", "violent", "deceptive", "impersonation", "other"]
    content: str = Field(default="", max_length=4000)


@router.post("/reports")
def report_output(body: ReportRequest, request: Request):
    user = getattr(request.state, "user", None)
    report_id = uuid.uuid4().hex
    with auth.db() as run:
        run(
            "INSERT INTO reports (id, user_id, kind, reason, content, created_at) VALUES (?, ?, ?, ?, ?, ?)",
            (report_id, user["id"] if user else "", body.kind, body.reason, body.content, time.time()),
        )
    # The text stays in the database; the log only says that there is something to review.
    logger.warning("AI output reported: id=%s kind=%s reason=%s", report_id, body.kind, body.reason)
    return {"status": "received"}
