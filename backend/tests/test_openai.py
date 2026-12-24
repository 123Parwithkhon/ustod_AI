"""Запрос к OpenAI: формат проверяется на локальном сервере-заглушке."""

import asyncio
import json
import threading
from http.server import BaseHTTPRequestHandler, HTTPServer

import pytest

from app.ai import tasks
from app.ai.provider import AIError, OpenAIProvider

ANSWER = {"grades": [{"number": 1, "score": 70, "feedback": "ok"}]}
SCHEMAS = [
    tasks.SummaryOut,
    tasks.TestOut,
    tasks.CaseOut,
    tasks.AnalysisOut,
    tasks.GradesOut,
    tasks.AssessmentOut,
]


@pytest.fixture
def server() -> HTTPServer:
    class Handler(BaseHTTPRequestHandler):
        def do_POST(self) -> None:  # noqa: N802
            body = json.loads(self.rfile.read(int(self.headers["Content-Length"])))
            self.server.requests.append(body)  # type: ignore[attr-defined]
            text = {"type": "output_text", "text": json.dumps(ANSWER), "annotations": []}
            message = {
                "id": "m",
                "type": "message",
                "role": "assistant",
                "status": "completed",
                "content": [text],
            }
            payload = json.dumps(
                {
                    "id": "r",
                    "object": "response",
                    "created_at": 1,
                    "model": "m",
                    "status": "completed",
                    "output": [message],
                    "parallel_tool_calls": False,
                    "tool_choice": "auto",
                    "tools": [],
                }
            ).encode()
            self.send_response(self.server.status)  # type: ignore[attr-defined]
            self.send_header("Content-Type", "application/json")
            self.send_header("Content-Length", str(len(payload)))
            self.end_headers()
            self.wfile.write(payload)

        def log_message(self, *_: object) -> None:
            pass

    http = HTTPServer(("127.0.0.1", 0), Handler)
    http.requests = []  # type: ignore[attr-defined]
    http.status = 200  # type: ignore[attr-defined]
    threading.Thread(target=http.serve_forever, daemon=True).start()
    yield http
    http.shutdown()
    http.server_close()


def _provider(server: HTTPServer) -> OpenAIProvider:
    provider = OpenAIProvider("key", "some-model")
    provider.client = provider.client.with_options(
        base_url=f"http://127.0.0.1:{server.server_port}/v1", max_retries=0
    )
    return provider


def test_structured_answer_is_parsed(server: HTTPServer) -> None:
    result = asyncio.run(_provider(server).complete("rules", "data", tasks.GradesOut))
    assert result.grades[0].score == 70


@pytest.mark.parametrize("schema", SCHEMAS)
def test_every_schema_is_sent_as_strict(server: HTTPServer, schema: type) -> None:
    try:
        asyncio.run(_provider(server).complete("rules", "data", schema))
    except ValueError:
        pass  # ответ заглушки подходит только к GradesOut, здесь важен запрос
    request = server.requests[0]  # type: ignore[attr-defined]
    assert request["text"]["format"]["strict"] is True
    assert request["text"]["format"]["schema"]["additionalProperties"] is False
    assert request["store"] is False


def test_service_error_has_a_code(server: HTTPServer) -> None:
    server.status = 500  # type: ignore[attr-defined]
    with pytest.raises(AIError, match="ai_unavailable"):
        asyncio.run(_provider(server).complete("rules", "data", tasks.GradesOut))
