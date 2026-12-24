"""Настройки приложения. Значения читаются из backend/.env."""

from functools import lru_cache
from pathlib import Path

from pydantic import Field, SecretStr
from pydantic_settings import BaseSettings, SettingsConfigDict
from sqlalchemy import URL

BACKEND_DIR = Path(__file__).resolve().parents[2]


class Settings(BaseSettings):
    model_config = SettingsConfigDict(
        env_file=BACKEND_DIR / ".env", env_file_encoding="utf-8", extra="ignore"
    )

    # Swagger (/docs) доступен только при debug=true
    debug: bool = False

    db_host: str = "127.0.0.1"
    db_port: int = Field(default=3306, ge=1, le=65535)
    db_name: str = "ustodai"
    db_user: str
    db_password: SecretStr

    jwt_secret: SecretStr = Field(min_length=32)
    session_days: int = Field(default=7, ge=1, le=90)
    cookie_secure: bool = False

    openai_api_key: SecretStr = SecretStr("")
    openai_model: str = "gpt-5.4-mini"

    storage_dir: Path = BACKEND_DIR / "storage"
    max_upload_mb: int = Field(default=20, ge=1, le=200)

    @property
    def database_url(self) -> URL:
        # URL.create сам экранирует спецсимволы в пароле
        return URL.create(
            "mysql+aiomysql",
            username=self.db_user,
            password=self.db_password.get_secret_value(),
            host=self.db_host,
            port=self.db_port,
            database=self.db_name,
            query={"charset": "utf8mb4"},
        )


@lru_cache
def get_settings() -> Settings:
    return Settings()
