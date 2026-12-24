"""Ошибки API. Клиент получает код, а текст на нужном языке подбирает сайт."""

from fastapi import HTTPException


class ApiError(HTTPException):
    def __init__(self, status_code: int, code: str) -> None:
        super().__init__(status_code=status_code, detail=code)


def not_found() -> ApiError:
    # Чужие и несуществующие записи неотличимы: ответ всегда 404
    return ApiError(404, "not_found")
