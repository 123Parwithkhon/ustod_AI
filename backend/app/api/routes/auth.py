"""Регистрация, вход, профиль."""

from fastapi import APIRouter, Response
from sqlalchemy import select

from app.core.database import SessionDep
from app.core.errors import ApiError
from app.core.security import (
    CurrentUser,
    clear_session_cookie,
    hash_password,
    login_limiter,
    register_limiter,
    set_session_cookie,
    verify_password,
)
from app.models import User
from app.schemas.api import LoginIn, PasswordIn, ProfileIn, RegisterIn, UserOut

router = APIRouter(prefix="/auth", tags=["auth"])


@router.post("/register", status_code=201, response_model=UserOut)
async def register(data: RegisterIn, response: Response, session: SessionDep) -> User:
    register_limiter.check("all")
    if await session.scalar(select(User.id).where(User.email == data.email)):
        raise ApiError(409, "email_taken")
    user = User(
        **data.model_dump(exclude={"password"}), password_hash=await hash_password(data.password)
    )
    session.add(user)
    await session.commit()
    set_session_cookie(response, user)
    return user


@router.post("/login", response_model=UserOut)
async def login(data: LoginIn, response: Response, session: SessionDep) -> User:
    login_limiter.check(data.email)
    user = await session.scalar(select(User).where(User.email == data.email))
    if not await verify_password(data.password, user.password_hash if user else None):
        raise ApiError(401, "bad_credentials")
    assert user is not None  # noqa: S101
    if not user.is_active:
        raise ApiError(403, "account_blocked")
    set_session_cookie(response, user)
    return user


@router.post("/logout", status_code=204)
async def logout(response: Response) -> None:
    clear_session_cookie(response)


@router.get("/me", response_model=UserOut)
async def me(user: CurrentUser) -> User:
    return user


@router.patch("/me", response_model=UserOut)
async def update_me(data: ProfileIn, user: CurrentUser, session: SessionDep) -> User:
    user.full_name = data.full_name
    user.preferred_language = data.preferred_language
    await session.commit()
    return user


@router.post("/password", status_code=204)
async def change_password(
    data: PasswordIn, user: CurrentUser, response: Response, session: SessionDep
) -> None:
    login_limiter.check(f"password:{user.id}")
    if not await verify_password(data.current_password, user.password_hash):
        raise ApiError(400, "wrong_password")
    user.password_hash = await hash_password(data.new_password)
    await session.commit()
    set_session_cookie(response, user)
