"""Пароли, cookie входа, текущий пользователь и ограничение частоты запросов."""

import asyncio
import hashlib
import time
from collections import defaultdict, deque
from datetime import UTC, datetime, timedelta
from typing import Annotated

import jwt
from argon2 import PasswordHasher
from argon2.exceptions import InvalidHashError, VerificationError
from fastapi import Depends, Request, Response

from app.core.config import get_settings
from app.core.database import SessionDep
from app.core.errors import ApiError
from app.models import User

COOKIE_NAME = "ustodai_session"
_hasher = PasswordHasher()
# Проверяется, когда email не найден: время ответа не выдаёт, есть ли такой пользователь
_DUMMY_HASH = _hasher.hash("unused-password")


async def hash_password(password: str) -> str:
    return await asyncio.to_thread(_hasher.hash, password)


async def verify_password(password: str, password_hash: str | None) -> bool:
    try:
        await asyncio.to_thread(_hasher.verify, password_hash or _DUMMY_HASH, password)
    except (VerificationError, InvalidHashError):
        return False
    return password_hash is not None


def _fingerprint(user: User) -> str:
    # После смены пароля старые cookie перестают действовать
    return hashlib.sha256(user.password_hash.encode()).hexdigest()[:16]


def set_session_cookie(response: Response, user: User) -> None:
    settings = get_settings()
    lifetime = timedelta(days=settings.session_days)
    token = jwt.encode(
        {"sub": user.id, "pwd": _fingerprint(user), "exp": datetime.now(UTC) + lifetime},
        settings.jwt_secret.get_secret_value(),
        algorithm="HS256",
    )
    response.set_cookie(
        COOKIE_NAME,
        token,
        max_age=int(lifetime.total_seconds()),
        httponly=True,
        secure=settings.cookie_secure,
        samesite="lax",
    )


def clear_session_cookie(response: Response) -> None:
    response.delete_cookie(COOKIE_NAME)


async def get_current_user(request: Request, session: SessionDep) -> User:
    try:
        payload = jwt.decode(
            request.cookies.get(COOKIE_NAME, ""),
            get_settings().jwt_secret.get_secret_value(),
            algorithms=["HS256"],
            options={"require": ["sub", "exp"]},
        )
    except jwt.InvalidTokenError as error:
        raise ApiError(401, "not_authenticated") from error
    user = await session.get(User, payload["sub"])
    if user is None or not user.is_active or payload.get("pwd") != _fingerprint(user):
        raise ApiError(401, "not_authenticated")
    return user


CurrentUser = Annotated[User, Depends(get_current_user)]


async def require_teacher(user: CurrentUser) -> User:
    if user.role != "teacher":
        raise ApiError(403, "forbidden")
    return user


async def require_student(user: CurrentUser) -> User:
    if user.role != "student":
        raise ApiError(403, "forbidden")
    return user


async def require_admin(user: CurrentUser) -> User:
    if user.role != "admin":
        raise ApiError(403, "forbidden")
    return user


Teacher = Annotated[User, Depends(require_teacher)]
Student = Annotated[User, Depends(require_student)]
Admin = Annotated[User, Depends(require_admin)]


class RateLimiter:
    """Скользящее окно в памяти. Для нескольких процессов нужен Redis."""

    def __init__(self, limit: int, seconds: int) -> None:
        self.limit = limit
        self.seconds = seconds
        self.hits: defaultdict[str, deque[float]] = defaultdict(deque)

    def check(self, key: str) -> None:
        now = time.monotonic()
        if len(self.hits) > 10_000:
            self.hits.clear()
        hits = self.hits[key]
        while hits and hits[0] <= now - self.seconds:
            hits.popleft()
        if len(hits) >= self.limit:
            raise ApiError(429, "too_many_requests")
        hits.append(now)


login_limiter = RateLimiter(limit=10, seconds=300)
register_limiter = RateLimiter(limit=60, seconds=60)
upload_limiter = RateLimiter(limit=30, seconds=3600)
ai_limiter = RateLimiter(limit=40, seconds=3600)
