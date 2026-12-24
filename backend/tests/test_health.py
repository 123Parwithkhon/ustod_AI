"""Тесты без MySQL: сессия базы подменяется."""

import pytest
from fastapi.testclient import TestClient
from sqlalchemy.exc import OperationalError

from app.api.routes.health import EXPECTED_TABLES
from app.core.config import Settings
from app.core.database import get_session
from app.main import app


class FakeSession:
    def __init__(self, tables: set[str] | None, updated: bool = True) -> None:
        self.tables = tables
        self.updated = updated

    async def scalars(self, _: object) -> list[str]:
        if self.tables is None:
            raise OperationalError("SELECT", {}, Exception("secret-host refused"))
        return list(self.tables)

    async def scalar(self, _: object) -> int:
        return int(self.updated)


@pytest.mark.parametrize(
    ("tables", "updated", "expected"),
    [
        (set(EXPECTED_TABLES), True, "ok"),
        (set(EXPECTED_TABLES), False, "schema_missing"),
        (set(), True, "schema_missing"),
        (set(EXPECTED_TABLES) - {"users"}, True, "schema_missing"),
        (None, True, "unavailable"),
    ],
)
def test_health_reports_database_status(
    tables: set[str] | None, updated: bool, expected: str
) -> None:
    app.dependency_overrides[get_session] = lambda: FakeSession(tables, updated)
    try:
        response = TestClient(app).get("/api/v1/health")
    finally:
        app.dependency_overrides.clear()
    assert response.status_code == 200
    assert response.json() == {"api": "ok", "database": expected}


def test_docs_are_hidden_without_debug() -> None:
    client = TestClient(app)
    assert client.get("/docs").status_code == 404
    assert client.get("/openapi.json").status_code == 404


def test_password_with_special_characters_survives_url() -> None:
    settings = Settings(db_user="u", db_password="p@ss:/word", jwt_secret="x" * 32)
    assert settings.database_url.password == "p@ss:/word"
