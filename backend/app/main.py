"""Точка входа: uvicorn app.main:app"""

import logging
from collections.abc import AsyncIterator
from contextlib import asynccontextmanager

from fastapi import FastAPI, Request
from fastapi.exceptions import RequestValidationError
from fastapi.responses import JSONResponse
from sqlalchemy.exc import IntegrityError, OperationalError, SQLAlchemyError

from app.api.router import api_router
from app.core.config import get_settings
from app.core.database import get_engine
from app.services.jobs import fail_interrupted

logger = logging.getLogger(__name__)


@asynccontextmanager
async def lifespan(_: FastAPI) -> AsyncIterator[None]:
    try:
        await fail_interrupted()
    except (SQLAlchemyError, OSError) as error:
        # Без базы сервер всё равно запускается, причина видна на /status
        logger.error("Database is not ready: %s", error)
    yield
    await get_engine().dispose()


def create_app() -> FastAPI:
    debug = get_settings().debug
    app = FastAPI(
        title="UstodAI API",
        version="0.1.0",
        lifespan=lifespan,
        docs_url="/docs" if debug else None,
        redoc_url=None,
        openapi_url="/openapi.json" if debug else None,
    )
    app.include_router(api_router)

    @app.exception_handler(RequestValidationError)
    async def invalid_request(_: Request, error: RequestValidationError) -> JSONResponse:
        # Введённые значения не возвращаем: среди них может быть пароль
        fields = [str(item["loc"][-1]) for item in error.errors()]
        return JSONResponse(
            status_code=422, content={"detail": "validation_error", "fields": fields}
        )

    @app.exception_handler(IntegrityError)
    async def conflict(_: Request, error: IntegrityError) -> JSONResponse:
        logger.warning("Integrity error: %s", error.orig)
        return JSONResponse(status_code=409, content={"detail": "conflict"})

    @app.exception_handler(OperationalError)
    async def database_down(_: Request, error: OperationalError) -> JSONResponse:
        logger.error("Database error: %s", error.orig)
        return JSONResponse(status_code=503, content={"detail": "database_unavailable"})

    @app.exception_handler(Exception)
    async def unhandled_error(_: Request, error: Exception) -> JSONResponse:
        logger.error("Unhandled error", exc_info=error)
        return JSONResponse(status_code=500, content={"detail": "internal_error"})

    return app


app = create_app()
