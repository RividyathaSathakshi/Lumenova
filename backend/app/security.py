"""Password hashing (scrypt), opaque session tokens in an HttpOnly cookie, and request guards."""
from __future__ import annotations

import base64
import hashlib
import hmac
import secrets
import time
from collections import defaultdict, deque
from datetime import datetime, timedelta, timezone

from fastapi import Cookie, Depends, Request, Response
from sqlalchemy.orm import Session

from .config import get_settings
from .db import get_db
from .errors import AppError
from .models import SessionToken, User

COOKIE = "lumenova_session"
_N, _R, _P = 2**14, 8, 1


def hash_password(password: str) -> str:
    salt = secrets.token_bytes(16)
    digest = hashlib.scrypt(password.encode(), salt=salt, n=_N, r=_R, p=_P, dklen=32)
    return "scrypt$%d$%d$%d$%s$%s" % (_N, _R, _P, base64.b64encode(salt).decode(), base64.b64encode(digest).decode())


def verify_password(password: str, stored: str) -> bool:
    try:
        _, n, r, p, salt, digest = stored.split("$")
        calc = hashlib.scrypt(password.encode(), salt=base64.b64decode(salt), n=int(n), r=int(r), p=int(p), dklen=32)
        return hmac.compare_digest(calc, base64.b64decode(digest))
    except (ValueError, TypeError):
        return False


def token_hash(token: str) -> str:
    return hashlib.sha256(token.encode()).hexdigest()


def _aware(dt: datetime) -> datetime:
    return dt if dt.tzinfo else dt.replace(tzinfo=timezone.utc)


def start_session(db: Session, response: Response, user: User) -> None:
    token = secrets.token_urlsafe(32)
    s = get_settings()
    expires = datetime.now(timezone.utc) + timedelta(days=s.session_days)
    db.add(SessionToken(token_hash=token_hash(token), user_id=user.id, expires_at=expires))
    db.commit()
    response.set_cookie(
        COOKIE, token, max_age=s.session_days * 86400, httponly=True, secure=s.cookie_secure, samesite="lax", path="/"
    )


def end_session(db: Session, response: Response, token: str | None) -> None:
    if token:
        db.query(SessionToken).filter_by(token_hash=token_hash(token)).delete()
        db.commit()
    response.delete_cookie(COOKIE, path="/")


def optional_user(
    db: Session = Depends(get_db), lumenova_session: str | None = Cookie(default=None)
) -> User | None:
    if not lumenova_session:
        return None
    row = db.get(SessionToken, token_hash(lumenova_session))
    if not row or _aware(row.expires_at) < datetime.now(timezone.utc):
        return None
    return db.get(User, row.user_id)


def current_user(user: User | None = Depends(optional_user)) -> User:
    if user is None:
        raise AppError(401, "not_authenticated", "Please sign in to continue.")
    return user


def health_consent(user: User = Depends(current_user)) -> User:
    if not user.consent_health_data:
        raise AppError(403, "consent_required", "Allow Lumenova to store your health records first, in your profile.")
    return user


def require_csrf_header(request: Request) -> None:
    """State changing requests from the browser must send X-Requested-With. Combined with
    SameSite=Lax cookies this blocks cross site form posts."""
    if request.method in ("POST", "PUT", "PATCH", "DELETE") and request.headers.get("x-requested-with") != "lumenova":
        raise AppError(403, "csrf", "Missing request header.")


class RateLimiter:
    """Small in memory sliding window limiter, per client IP and bucket."""

    def __init__(self) -> None:
        self.hits: dict[str, deque] = defaultdict(deque)

    def check(self, key: str, limit: int, window: float) -> None:
        now = time.monotonic()
        q = self.hits[key]
        while q and now - q[0] > window:
            q.popleft()
        if len(q) >= limit:
            raise AppError(429, "rate_limited", "Too many requests. Please wait a moment and try again.")
        q.append(now)


limiter = RateLimiter()


def rate_limit(bucket: str, limit: int, window: float = 60.0):
    def dep(request: Request) -> None:
        ip = request.client.host if request.client else "unknown"
        limiter.check(f"{bucket}:{ip}", limit, window)

    return dep
