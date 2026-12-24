from typing import Literal

from pydantic import BaseModel

DatabaseStatus = Literal["ok", "schema_missing", "unavailable"]


class HealthResponse(BaseModel):
    api: Literal["ok"] = "ok"
    database: DatabaseStatus
