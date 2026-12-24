"""Общие типы полей."""

from datetime import UTC, datetime
from typing import Annotated

from pydantic import AfterValidator, BaseModel, ConfigDict, StringConstraints


def _as_utc(value: datetime) -> datetime:
    return value.replace(tzinfo=UTC) if value.tzinfo is None else value.astimezone(UTC)


# База хранит UTC без пояса, наружу время уходит с явным поясом
UtcDatetime = Annotated[datetime, AfterValidator(_as_utc)]


Title = Annotated[str, StringConstraints(strip_whitespace=True, min_length=1, max_length=255)]
LongText = Annotated[str, StringConstraints(strip_whitespace=True, min_length=1, max_length=20000)]
OptionalText = Annotated[str, StringConstraints(strip_whitespace=True, max_length=10000)]


class Out(BaseModel):
    model_config = ConfigDict(from_attributes=True)
