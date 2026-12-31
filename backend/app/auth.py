import hashlib, secrets, time, smtplib, ssl
from email.message import EmailMessage
from argon2 import PasswordHasher
from argon2.exceptions import VerifyMismatchError
from fastapi import APIRouter, Depends, HTTPException, Request, Response
from pydantic import BaseModel, EmailStr, Field, field_validator
import unicodedata
from sqlalchemy import select, delete, update, func
from app.db.accounts import accounts as users, tokens, events, attempts
from app.db.session import get_db
from app.core.config import settings as cfg

hasher = PasswordHasher()
dummy = hasher.hash(secrets.token_urlsafe())


def now():
    return int(time.time())


def digest(value):
    return hashlib.sha256(value.encode()).hexdigest()


def guard(request: Request, response: Response):
    response.headers["Cache-Control"] = "no-store"
    if request.method != "GET" and (
        request.headers.get("X-TalentIQ") != "1"
        or request.headers.get("origin") not in [None, *cfg.cors_origins]
    ):
        raise HTTPException(403, "Invalid request origin")


router = APIRouter(prefix="/auth", dependencies=[Depends(guard)])


def audit(db, action):
    db.execute(
        events.insert().values(
            id=secrets.token_hex(), owner=db.info["owner"], action=action, created=now()
        )
    )


def authenticated(request: Request, db=Depends(get_db), _=Depends(guard)):
    key = digest(request.cookies.get("tiq", ""))
    user = db.execute(
        select(users.c.id, users.c.email, users.c.full_name)
        .join(tokens)
        .where(tokens.c.id == key, tokens.c.kind == "session", tokens.c.expires > now())
    ).first()
    if not user:
        raise HTTPException(401, "Please sign in again")
    db.info.update(owner=user.id, key=key)
    return user


class Address(BaseModel):
    email: EmailStr

    @field_validator("email", mode="before")
    @classmethod
    def strict_email(cls, value):
        if not isinstance(value,str) or len(value)>254 or any(
            c.isspace() or c in "<>" or unicodedata.category(c) in ("Cf","Cc") for c in value
        ):
            raise ValueError("Enter an email address without spaces.")
        return value


def check_password(value: str):
    if not any(not c.isspace() and unicodedata.category(c) not in ("Cf","Cc") for c in value):
        raise ValueError("Password cannot be blank.")
    return value


class Credentials(Address):
    validate_password = field_validator("password")(check_password)
    password: str = Field(min_length=12, max_length=256)


class Reset(BaseModel):
    validate_password = field_validator("password")(check_password)
    token: str = Field(min_length=32, max_length=128)
    password: str = Field(min_length=12, max_length=256)


def limit(db, request, email, maximum):
    db.execute(delete(attempts).where(attempts.c.created < now() - 900))
    for value, n in [(email, maximum), (request.client.host, 60)]:
        bucket = digest(request.url.path + value)
        if (
            db.scalar(
                select(func.count())
                .select_from(attempts)
                .where(attempts.c.bucket == bucket)
            )
            >= n
        ):
            raise HTTPException(429, "Too many requests. Try again in 15 minutes.")
        db.execute(
            attempts.insert().values(
                id=secrets.token_hex(), bucket=bucket, created=now()
            )
        )
    db.commit()


def issue(db, uid, kind, seconds, device=""):
    raw = secrets.token_urlsafe(32)
    db.execute(
        tokens.insert().values(
            id=digest(raw),
            owner=uid,
            kind=kind,
            created=now(),
            expires=now() + seconds,
            device=device[:200],
        )
    )
    return raw


class Signup(Credentials):
    full_name: str = Field(max_length=120)
    confirm_password: str

    @field_validator("full_name")
    @classmethod
    def valid_name(cls, value):
        value = " ".join(value.split())
        if len(value)<2 or not value[0].isalpha() or any(
            not c.isalpha() and not unicodedata.category(c).startswith("M")
            and c not in " .’'-" for c in value
        ):
            raise ValueError("Enter a valid full name.")
        return value


@router.post("/signup")
def signup_account(data: Signup, request: Request, response: Response, db=Depends(get_db)):
    if not data.full_name.strip():
        raise HTTPException(422, "Enter your full name.")
    if data.password != data.confirm_password:
        raise HTTPException(422, "Passwords do not match.")
    return login(data, request, response, db)


@router.post("/login")
def login(data: Credentials, request: Request, response: Response, db=Depends(get_db)):
    email = data.email.lower()
    limit(db, request, email, 10)
    signup = isinstance(data, Signup)
    if signup:
        from sqlalchemy.exc import IntegrityError

        uid = secrets.token_hex(16)
        try:
            db.execute(
                users.insert().values(
                    id=uid, email=email, full_name=data.full_name.strip(), password=hasher.hash(data.password)
                )
            )
        except IntegrityError:
            raise HTTPException(
                409, "Unable to register. Try signing in or resetting your password."
            )
    else:
        user = db.execute(
            select(users).where(users.c.email == email).with_for_update()
        ).first()
        try:
            hasher.verify(user.password if user else dummy, data.password)
        except VerifyMismatchError:
            raise HTTPException(401, "Invalid email or password")
        if not user:
            raise HTTPException(401, "Invalid email or password")
        uid = user.id
    db.info["owner"] = uid
    audit(db, "Account created" if signup else "Signed in")
    raw = issue(db, uid, "session", 604800, request.headers.get("user-agent", ""))
    db.commit()
    response.set_cookie(
        "tiq",
        raw,
        max_age=604800,
        httponly=True,
        # Local development commonly runs on HTTP. A Secure cookie is ignored
        # by the browser on HTTP, which breaks session persistence in new tabs.
        secure=request.url.scheme == "https",
        samesite="lax",
    )
    return {"email": email, "full_name": db.scalar(select(users.c.full_name).where(users.c.email == email))}


@router.get("/me")
def me(user=Depends(authenticated)):
    return {"email": user.email, "full_name": user.full_name}


@router.get("/history")
def history(user=Depends(authenticated), db=Depends(get_db)):
    return [
        dict(row)
        for row in db.execute(
            select(events.c.action, events.c.created)
            .where(events.c.owner == user.id)
            .order_by(events.c.created.desc())
            .limit(100)
        ).mappings()
    ]


@router.get("/sessions")
def sessions(user=Depends(authenticated), db=Depends(get_db)):
    return [
        dict(
            id=t.id,
            current=t.id == db.info["key"],
            device=t.device,
            created=t.created,
            expires=t.expires,
        )
        for t in db.execute(
            select(tokens).where(
                tokens.c.owner == user.id,
                tokens.c.kind == "session",
                tokens.c.expires > now(),
            )
        )
    ]


@router.delete("/sessions/{key}")
def logout(
    key: str, response: Response, user=Depends(authenticated), db=Depends(get_db)
):
    if key == "current":
        key = db.info["key"]
    if key == db.info["key"]:
        response.delete_cookie("tiq")
    if not db.execute(
        delete(tokens).where(
            tokens.c.owner == user.id, tokens.c.kind == "session", tokens.c.id == key
        )
    ).rowcount:
        raise HTTPException(404, "Session expired")
    audit(db, "Session ended")
    db.commit()


@router.post("/forgot")
def forgot(data: Address, request: Request, db=Depends(get_db)):
    if not cfg.smtp_host or not cfg.smtp_from:
        raise HTTPException(503, "Email delivery requires SMTP configuration.")
    email = data.email.lower()
    limit(db, request, email, 3)
    uid = db.scalar(select(users.c.id).where(users.c.email == email).with_for_update())
    if uid:
        db.execute(
            delete(tokens).where(tokens.c.owner == uid, tokens.c.kind == "reset")
        )
        raw = issue(db, uid, "reset", 900)
        msg = EmailMessage()
        msg["From"] = cfg.smtp_from
        msg["To"] = email
        msg["Subject"] = "Reset your TalentIQ password"
        msg.set_content(
            f"Open this link within 15 minutes to reset your password. Ignore this email if you did not request it.\n{cfg.cors_origins[0]}/#reset={raw}"
        )
        try:
            with smtplib.SMTP(cfg.smtp_host, cfg.smtp_port, timeout=10) as smtp:
                smtp.starttls(context=ssl.create_default_context())
                if cfg.smtp_user:
                    smtp.login(cfg.smtp_user, cfg.smtp_password)
                smtp.send_message(msg)
        except (OSError, smtplib.SMTPException):
            raise HTTPException(503, "Email delivery failed")
        db.commit()


@router.post("/reset")
def reset(data: Reset, db=Depends(get_db)):
    valid = (
        (tokens.c.id == digest(data.token))
        & (tokens.c.kind == "reset")
        & (tokens.c.expires > now())
    )
    uid = db.scalar(
        select(users.c.id).join(tokens).where(valid).with_for_update(of=users)
    )
    if not uid or not db.execute(delete(tokens).where(valid)).rowcount:
        raise HTTPException(400, "Invalid or expired reset link")
    db.execute(
        update(users)
        .where(users.c.id == uid)
        .values(password=hasher.hash(data.password))
    )
    db.execute(delete(tokens).where(tokens.c.owner == uid))
    db.info["owner"] = uid
    audit(db, "Password reset • all sessions ended")
    db.commit()
