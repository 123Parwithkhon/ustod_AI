"""Окружение тестов задаётся до импорта приложения. Настоящий .env не используется."""

import os
import tempfile

os.environ.update(
    DEBUG="false",
    JWT_SECRET="x" * 40,
    COOKIE_SECURE="false",
    OPENAI_API_KEY="",
    STORAGE_DIR=tempfile.mkdtemp(prefix="ustodai-test-"),
    DB_HOST="127.0.0.1",
    DB_PORT=os.environ.get("TEST_DB_PORT", "1"),
    DB_NAME="ustodai_test",
    DB_USER=os.environ.get("TEST_DB_USER", "test"),
    DB_PASSWORD=os.environ.get("TEST_DB_PASSWORD", "p@ss:/word"),
)
