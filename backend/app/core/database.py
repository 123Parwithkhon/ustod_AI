"""Асинхронное подключение к MySQL."""

from collections.abc import AsyncIterator
from functools import lru_cache
from typing import Annotated

from fastapi import Depends
from sqlalchemy.ext.asyncio import AsyncEngine, AsyncSession, create_async_engine

from app.core.config import get_settings


@lru_cache
def get_engine() -> AsyncEngine:
    return create_async_engine(
        get_settings().database_url,
        pool_pre_ping=True,
        pool_recycle=1800,
        # Сессия всегда в UTC, независимо от часового пояса сервера MySQL
        connect_args={"connect_timeout": 5, "init_command": "SET time_zone = '+00:00'"},
    )


def new_session() -> AsyncSession:
    return AsyncSession(get_engine(), expire_on_commit=False)


async def get_session() -> AsyncIterator[AsyncSession]:
    async with new_session() as session:
        yield session


SessionDep = Annotated[AsyncSession, Depends(get_session)]
