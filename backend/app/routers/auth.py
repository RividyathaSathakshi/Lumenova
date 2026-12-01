import secrets
from datetime import datetime, timedelta, timezone

from fastapi import APIRouter, Cookie, Depends, Response
from sqlalchemy.orm import Session

from ..config import get_settings
from ..db import get_db
from ..errors import AppError
from ..models import PasswordReset, SessionToken, User
from ..schemas import ForgotIn, LoginIn, ProfileOut, RegisterIn, ResetIn
from ..security import (
    COOKIE,
    _aware,
    current_user,
    optional_user,
    end_session,
    hash_password,
    rate_limit,
    require_csrf_header,
    start_session,
    token_hash,
    verify_password,
)
from ..services import mailer

router = APIRouter(prefix="/auth", tags=["auth"], dependencies=[Depends(require_csrf_header)])
_DUMMY = hash_password("not-a-real-password")


def profile(u: User) -> ProfileOut:
    return ProfileOut(
        id=u.id,
        email=u.email,
        display_name=u.display_name,
        consent_health_data=u.consent_health_data,
        consent_images=u.consent_images,
        preferences=u.preferences or {},
        created_at=u.created_at,
    )


@router.post("/register", status_code=201, response_model=ProfileOut, dependencies=[Depends(rate_limit("auth", 10))])
def register(body: RegisterIn, response: Response, db: Session = Depends(get_db)):
    if not body.consent_health_data:
        raise AppError(422, "consent_required", "Please agree to Lumenova storing your health records to create an account.")
    if db.query(User).filter_by(email=body.email).first():
        raise AppError(409, "email_taken", "An account with this email already exists.")
    user = User(
        email=body.email,
        password_hash=hash_password(body.password),
        display_name=body.display_name.strip(),
        consent_health_data=True,
        consent_at=datetime.now(timezone.utc),
    )
    db.add(user)
    db.commit()
    start_session(db, response, user)
    return profile(user)


@router.post("/login", response_model=ProfileOut, dependencies=[Depends(rate_limit("auth", 10))])
def login(body: LoginIn, response: Response, db: Session = Depends(get_db)):
    user = db.query(User).filter_by(email=body.email).first()
    # Hash even when the user does not exist, so timing does not reveal accounts.
    ok = verify_password(body.password, user.password_hash if user else _DUMMY)
    if not user or not ok:
        raise AppError(401, "invalid_credentials", "Email or password is not correct.")
    start_session(db, response, user)
    return profile(user)


@router.post("/logout", status_code=204)
def logout(response: Response, db: Session = Depends(get_db), lumenova_session: str | None = Cookie(default=None)):
    end_session(db, response, lumenova_session)
    response.status_code = 204
    return response


@router.get("/session", summary="The signed in user, or null for guests (always 200)")
def session(user: User | None = Depends(optional_user)):
    return {"user": profile(user).model_dump(mode="json") if user else None}


@router.get("/me", response_model=ProfileOut)
def me(user: User = Depends(current_user)):
    return profile(user)


@router.post("/forgot", status_code=202, dependencies=[Depends(rate_limit("forgot", 5, 300))])
def forgot(body: ForgotIn, db: Session = Depends(get_db)):
    s = get_settings()
    if not s.smtp_configured:
        raise AppError(503, "email_not_configured", "Password reset by email is not set up on this server yet.")
    user = db.query(User).filter_by(email=body.email).first()
    if user:
        token = secrets.token_urlsafe(32)
        db.add(PasswordReset(token_hash=token_hash(token), user_id=user.id, expires_at=datetime.now(timezone.utc) + timedelta(hours=1)))
        db.commit()
        link = f"{s.public_url.rstrip('/')}/reset-password?token={token}"
        mailer.send(user.email, "Reset your Lumenova password", f"Use this link within one hour to choose a new password:\n{link}\n\nIf you did not ask for this, ignore this email.")
    # Same answer whether or not the account exists.
    return {"message": "If an account exists for that email, a reset link has been sent."}


@router.post("/reset", status_code=204, dependencies=[Depends(rate_limit("reset", 10, 300))])
def reset(body: ResetIn, response: Response, db: Session = Depends(get_db)):
    row = db.get(PasswordReset, token_hash(body.token))
    if not row or row.used or _aware(row.expires_at) < datetime.now(timezone.utc):
        raise AppError(400, "invalid_token", "This reset link is not valid or has expired.")
    user = db.get(User, row.user_id)
    user.password_hash = hash_password(body.password)
    row.used = True
    db.query(SessionToken).filter_by(user_id=user.id).delete()  # sign out everywhere
    db.commit()
    response.delete_cookie(COOKIE, path="/")
    response.status_code = 204
    return response
