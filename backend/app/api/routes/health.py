"""Проверка состояния API и базы данных."""

import logging

from fastapi import APIRouter
from sqlalchemy import text
from sqlalchemy.exc import SQLAlchemyError

from app.core.database import SessionDep
from app.schemas.health import DatabaseStatus, HealthResponse

logger = logging.getLogger(__name__)
router = APIRouter(tags=["health"])

EXPECTED_TABLES = frozenset(
    {
        "users",
        "courses",
        "course_students",
        "documents",
        "summaries",
        "tests",
        "questions",
        "practical_cases",
        "assignments",
        "submissions",
        "verification_questions",
        "student_answers",
        "verification_results",
        "test_attempts",
        "generation_jobs",
    }
)


async def check_database(session: SessionDep) -> DatabaseStatus:
    try:
        rows = await session.scalars(
            text("SELECT table_name FROM information_schema.tables WHERE table_schema = DATABASE()")
        )
        return "ok" if EXPECTED_TABLES <= set(rows) else "schema_missing"
    except (SQLAlchemyError, OSError) as error:
        # Подробности остаются в журнале сервера, клиент получает только статус
        logger.error("Database check failed: %s", error)
        return "unavailable"


@router.get("/health")
async def health(session: SessionDep) -> HealthResponse:
    return HealthResponse(database=await check_database(session))
