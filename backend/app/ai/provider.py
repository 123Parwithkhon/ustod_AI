"""AI-провайдер за общим интерфейсом.

Чтобы подключить другую модель, напишите класс с методом complete
и верните его из get_provider. Остальной код менять не придётся.
"""

import logging
from collections.abc import Callable
from functools import lru_cache
from typing import Protocol

from openai import AsyncOpenAI, OpenAIError
from pydantic import BaseModel, ValidationError

from app.core.config import get_settings

logger = logging.getLogger(__name__)


class AIError(Exception):
    def __init__(self, code: str) -> None:
        super().__init__(code)
        self.code = code


class AIProvider(Protocol):
    async def complete[T: BaseModel](self, instructions: str, data: str, schema: type[T]) -> T: ...


class OpenAIProvider:
    def __init__(self, api_key: str, model: str) -> None:
        self.client = AsyncOpenAI(api_key=api_key, timeout=240, max_retries=2)
        self.model = model

    async def complete[T: BaseModel](self, instructions: str, data: str, schema: type[T]) -> T:
        try:
            response = await self.client.responses.parse(
                model=self.model,
                instructions=instructions,
                input=data,
                text_format=schema,
                store=False,
            )
        except OpenAIError as error:
            logger.error("OpenAI request failed: %s", type(error).__name__)
            raise AIError("ai_unavailable") from error
        except ValidationError as error:
            raise ValueError("The response did not match the schema") from error
        if response.output_parsed is None:
            raise ValueError("The response was empty or refused")
        return response.output_parsed


def ai_configured() -> bool:
    return bool(get_settings().openai_api_key.get_secret_value())


@lru_cache
def get_provider() -> AIProvider:
    settings = get_settings()
    if not ai_configured():
        raise AIError("ai_not_configured")
    return OpenAIProvider(settings.openai_api_key.get_secret_value(), settings.openai_model)


async def generate[T: BaseModel](
    instructions: str, data: str, schema: type[T], check: Callable[[T], None]
) -> T:
    """Запрос с проверкой смысла ответа. При ошибке одна повторная попытка."""
    provider = get_provider()
    prompt = instructions
    for _ in range(2):
        try:
            result = await provider.complete(prompt, data, schema)
            check(result)
            return result
        except ValueError as error:
            logger.warning("AI answer rejected: %s", error)
            prompt = f"{instructions}\n\nYour previous answer was rejected: {error}. Fix this."
    raise AIError("ai_bad_response")
