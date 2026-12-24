"""Полный путь преподавателя и студента на настоящем MySQL. AI подменён.

Нужен отдельный тестовый сервер: база ustodai_test удаляется и создаётся заново.
Запуск: задать TEST_DB_PORT, TEST_DB_USER, TEST_DB_PASSWORD. Без них тест пропускается.
"""

import asyncio
import io
import os
import xml.etree.ElementTree as ET
from pathlib import Path
from typing import Any

import aiomysql
import httpx
import pymupdf
import pytest
from docx import Document as DocxDocument
from openpyxl import load_workbook
from pydantic import BaseModel

from app.ai import provider, tasks
from app.core.config import get_settings
from app.core.database import get_engine
from app.create_admin import save_admin
from app.main import app
from app.schemas.api import AdminUserIn

SCHEMA = Path(__file__).parents[2] / "database" / "01_schema.sql"
DOCX_MIME = "application/vnd.openxmlformats-officedocument.wordprocessingml.document"

pytestmark = pytest.mark.skipif("TEST_DB_PORT" not in os.environ, reason="TEST_DB_PORT not set")


class FakeAI:
    def __init__(self) -> None:
        self.fail = False
        self.bad_answers = 0
        self.inputs: list[str] = []

    async def complete(self, instructions: str, data: str, schema: type[BaseModel]) -> Any:
        self.inputs.append(data)
        if self.fail:
            raise provider.AIError("ai_unavailable")
        if schema is tasks.SummaryOut:
            return tasks.SummaryOut(
                title="Тема",
                main_idea="Идея",
                brief="Кратко",
                definitions=[],
                theses=["Тезис"],
                conclusions=["Вывод"],
            )
        if schema is tasks.TestOut:
            single = tasks.QuestionOut(
                question_text='=1+1 <b>"Вопрос"</b> & Ҷавоб',
                question_type="single_choice",
                options=["А", "Б", "В", "Г"],
                correct_indexes=[2],
                reference_answer="",
                explanation="Потому",
            )
            multiple = single.model_copy(
                update={"question_type": "multiple_choice", "correct_indexes": [3, 0]}
            )
            opened = single.model_copy(
                update={
                    "question_type": "open_answer",
                    "options": [],
                    "correct_indexes": [],
                    "reference_answer": "Эталон",
                }
            )
            group = [single, single, multiple, multiple, opened]
            size = 5
            if self.bad_answers:
                self.bad_answers -= 1
                size = 4
            return tasks.TestOut(title="Тест/1", easy=group[:size], medium=group, hard=group)
        if schema is tasks.CaseOut:
            return tasks.CaseOut(
                title="Кейс",
                situation="С",
                problem="П",
                task="З",
                expected_solution="СЕКРЕТ-РЕШЕНИЕ",
                criteria=[
                    tasks.Criterion(name="A", weight=60, description=""),
                    tasks.Criterion(name="B", weight=40, description=""),
                ],
            )
        if schema is tasks.AnalysisOut:
            return tasks.AnalysisOut(
                topic="СЕКРЕТ-АНАЛИЗ",
                problem="",
                theses=[],
                arguments=[],
                methods=[],
                conclusions=[],
                concepts=[],
                questions=[
                    tasks.ControlQuestion(
                        focus=focus,
                        question_text=f"Вопрос {focus}",
                        expected_answer="СЕКРЕТ-ОТВЕТ",
                        criteria=["СЕКРЕТ-КРИТЕРИЙ"],
                        difficulty="medium",
                    )
                    for focus in ("topic", "concepts", "arguments", "methods", "conclusions")
                ],
            )
        count = data.count('"number"')
        grades = [tasks.Grade(number=n, score=80, feedback="Хорошо") for n in range(1, count + 1)]
        if schema is tasks.GradesOut:
            return tasks.GradesOut(grades=grades)
        return tasks.AssessmentOut(
            grades=grades,
            overall_feedback="Итог",
            strengths=["С"],
            weaknesses=["Н"],
            recommendations=["Р"],
        )


def docx_file(text: str = "Текст лекции о ледниках и реках Таджикистана. ") -> bytes:
    document = DocxDocument()
    document.add_paragraph(text * 10)
    buffer = io.BytesIO()
    document.save(buffer)
    return buffer.getvalue()


def pdf_file() -> bytes:
    pdf = pymupdf.open()
    page = pdf.new_page()
    for line in range(12):
        page.insert_text((50, 50 + line * 20), "Glaciers feed the rivers of the country.")
    return pdf.tobytes()


async def create_schema() -> None:
    connection = await aiomysql.connect(
        host="127.0.0.1",
        port=int(os.environ["TEST_DB_PORT"]),
        user=os.environ.get("TEST_DB_USER", "root"),
        password=os.environ.get("TEST_DB_PASSWORD", ""),
        autocommit=True,
        charset="utf8mb4",
        client_flag=65536,
    )
    script = (
        SCHEMA.read_text("utf-8")
        .replace("EXISTS ustodai", "EXISTS ustodai_test")
        .replace("USE ustodai;", "USE ustodai_test;")
    )
    async with connection.cursor() as cursor:
        await cursor.execute("DROP DATABASE IF EXISTS ustodai_test;" + script)
        while await cursor.nextset():
            pass
    connection.close()


class Api:
    def __init__(self, ip: str = "test") -> None:
        self.http = httpx.AsyncClient(
            transport=httpx.ASGITransport(app=app), base_url=f"http://{ip}/api/v1"
        )

    async def call(self, method: str, path: str, status: int, **kwargs: Any) -> Any:
        response = await self.http.request(method, path, **kwargs)
        assert response.status_code == status, f"{method} {path}: {response.text}"
        is_json = "json" in response.headers.get("content-type", "")
        return response.json() if response.content and is_json else response

    async def register(self, email: str, role: str) -> dict[str, Any]:
        return await self.call(
            "POST",
            "/auth/register",
            201,
            json={
                "email": email,
                "password": "password1",
                "full_name": f"Имя {email}",
                "role": role,
            },
        )


async def check_admin(teacher: Api, other_teacher: Api, student: Api, guest: Api) -> None:
    guest.http.cookies.clear()
    body = {"email": "root@x.tj", "password": "password1", "full_name": "Админ", "role": "admin"}
    await guest.call("POST", "/auth/register", 422, json=body)
    assert "создан" in await save_admin(AdminUserIn(**body))
    assert "изменён" in await save_admin(AdminUserIn(**body))
    assert "занята" in await save_admin(AdminUserIn(**{**body, "email": "teacher@x.tj"}))
    admin = Api()
    me = await admin.call("POST", "/auth/login", 200, json=body)
    assert me["role"] == "admin"

    # Чужие роли не попадают в администрирование, админ не попадает в чужие кабинеты
    some_id = (await teacher.call("GET", "/auth/me", 200))["id"]
    for client, status in ((guest, 401), (student, 403), (teacher, 403)):
        await client.call("GET", "/admin/users", status)
        await client.call("GET", "/admin/courses", status)
        await client.call("GET", f"/admin/users/{some_id}", status)
        await client.call("POST", "/admin/users", status, json=body)
        await client.call("PATCH", f"/admin/users/{some_id}", status, json={"role": "admin"})
        new_password = {"new_password": "password9"}
        await client.call("POST", f"/admin/users/{some_id}/password", status, json=new_password)
        await client.call("DELETE", f"/admin/users/{some_id}", status)
    await admin.call("POST", "/courses", 403, json={"title": "Х", "language": "ru"})
    assert await admin.call("GET", "/courses", 200) == []
    assert (await admin.call("GET", "/dashboard", 200))["counts"] == {
        "teachers": 2,
        "all_students": 2,
        "all_courses": 1,
        "all_works": 1,
    }

    # Поиск, страницы, список курсов
    users = await admin.call("GET", "/admin/users", 200)
    assert (users["total"], users["page_count"]) == (5, 1)
    assert "password" not in str(users)
    found = await admin.call("GET", "/admin/users", 200, params={"q": "S2@X", "role": "student"})
    assert [item["email"] for item in found["items"]] == ["s2@x.tj"]
    assert (await admin.call("GET", "/admin/users", 200, params={"q": "%"}))["total"] == 0
    assert (await admin.call("GET", "/admin/users", 200, params={"page": 2}))["items"] == []
    course = (await admin.call("GET", "/admin/courses", 200))[0]
    assert (course["student_count"], course["assignment_count"]) == (1, 1)

    # Свой аккаунт закрыть нельзя
    own_url = f"/admin/users/{me['id']}"
    await admin.call("PATCH", own_url, 409, json={"is_active": False})
    await admin.call("DELETE", own_url, 409)
    await admin.call("DELETE", "/admin/users/unknown", 404)

    # Аккаунт с курсами не удаляется и не меняет роль
    busy_url = f"/admin/users/{some_id}"
    assert (await admin.call("GET", busy_url, 200))["has_data"] is True
    await admin.call("DELETE", busy_url, 409)
    await admin.call("PATCH", busy_url, 409, json={"role": "student"})

    # Блокировка сразу закрывает открытую сессию
    await admin.call("PATCH", busy_url, 204, json={"is_active": False})
    await teacher.call("GET", "/auth/me", 401)
    login = {"email": "teacher@x.tj", "password": "password1"}
    assert (await teacher.call("POST", "/auth/login", 403, json=login))["detail"] == (
        "account_blocked"
    )
    wrong = {**login, "password": "wrong-password"}
    await teacher.call("POST", "/auth/login", 401, json=wrong)
    await admin.call("PATCH", busy_url, 204, json={"is_active": True})
    await teacher.call("POST", "/auth/login", 200, json=login)

    # Новый пароль: старая сессия закрывается
    other_id = (await other_teacher.call("GET", "/auth/me", 200))["id"]
    other_url = f"/admin/users/{other_id}"
    await admin.call("POST", f"{other_url}/password", 204, json={"new_password": "password9"})
    await other_teacher.call("GET", "/auth/me", 401)
    login = {"email": "teacher2@x.tj", "password": "password9"}
    await other_teacher.call("POST", "/auth/login", 200, json=login)

    # Пустой аккаунт: смена роли, создание, удаление
    await admin.call("PATCH", other_url, 204, json={"role": "student", "full_name": "Новое имя"})
    changed = await other_teacher.call("GET", "/auth/me", 200)
    assert (changed["role"], changed["full_name"]) == ("student", "Новое имя")
    await admin.call("DELETE", other_url, 204)
    await other_teacher.call("GET", "/auth/me", 401)
    new_user = {**body, "email": "new@x.tj", "role": "teacher"}
    await admin.call("POST", "/admin/users", 201, json=new_user)
    await admin.call("POST", "/admin/users", 409, json=new_user)


def test_everything(monkeypatch: pytest.MonkeyPatch) -> None:
    ai = FakeAI()
    asyncio.run(run_everything(ai, monkeypatch))


async def run_everything(ai: FakeAI, monkeypatch: pytest.MonkeyPatch) -> None:
    await create_schema()
    teacher, other_teacher, student, other_student, guest = (Api() for _ in range(5))

    # --- Вход и роли ---
    assert (await teacher.call("GET", "/health", 200))["database"] == "ok"
    await teacher.register("Teacher@x.tj", "teacher")
    await other_teacher.register("teacher2@x.tj", "teacher")
    await student.register("s1@x.tj", "student")
    await other_student.register("s2@x.tj", "student")
    assert (await teacher.call("GET", "/auth/me", 200))["email"] == "teacher@x.tj"
    await guest.call("GET", "/auth/me", 401)
    await guest.call("GET", "/courses", 401)
    error = await guest.call(
        "POST", "/auth/login", 401, json={"email": "s1@x.tj", "password": "wrong-password"}
    )
    assert error["detail"] == "bad_credentials"
    error = await guest.call(
        "POST",
        "/auth/register",
        422,
        json={"email": "bad", "password": "short", "full_name": "x", "role": "admin"},
    )
    assert "short" not in str(error)
    await guest.call(
        "POST",
        "/auth/register",
        409,
        json={"email": "S1@x.tj", "password": "password1", "full_name": "Имя", "role": "student"},
    )

    # --- Курсы ---
    course = await teacher.call("POST", "/courses", 201, json={"title": "Гео", "language": "ru"})
    course_url = f"/courses/{course['id']}"
    await student.call("POST", "/courses", 403, json={"title": "Х", "language": "ru"})
    await student.call("GET", course_url, 404)
    await other_teacher.call("GET", course_url, 404)
    await other_teacher.call("PUT", course_url, 404, json={"title": "Х", "language": "ru"})
    await other_teacher.call("DELETE", course_url, 404)
    await other_teacher.call("POST", f"{course_url}/students", 404, json={"email": "s2@x.tj"})
    await teacher.call("POST", f"{course_url}/students", 404, json={"email": "teacher2@x.tj"})
    await teacher.call("POST", f"{course_url}/students", 204, json={"email": "s1@x.tj"})
    await teacher.call("POST", f"{course_url}/students", 409, json={"email": "s1@x.tj"})
    assert (await student.call("GET", course_url, 200))["student_count"] == 1
    await student.call("GET", f"{course_url}/students", 403)

    # --- Файлы ---
    form = {"title": "Лекция", "course_id": course["id"], "original_language": "ru"}

    async def upload(client: Api, status: int, content: bytes, name: str = "a.docx") -> Any:
        return await client.call(
            "POST", "/documents", status, data=form, files={"file": (name, content, DOCX_MIME)}
        )

    assert (await upload(teacher, 415, b"MZ" + b"0" * 900))["detail"] == "file_type"
    assert (await upload(teacher, 422, docx_file("x")))["detail"] == "text_too_short"
    assert (await upload(teacher, 422, b"%PDF-1.7 broken"))["detail"] == "file_damaged"
    monkeypatch.setattr(get_settings(), "max_upload_mb", 0)
    assert (await upload(teacher, 413, docx_file()))["detail"] == "file_too_large"
    monkeypatch.setattr(get_settings(), "max_upload_mb", 20)
    await upload(other_teacher, 404, docx_file())
    pdf = await upload(teacher, 201, pdf_file(), "../../evil.pdf")
    assert pdf["file_type"] == "pdf"
    document = await upload(teacher, 201, docx_file())
    document_url = f"/documents/{document['id']}"
    await student.call("GET", document_url, 404)
    await student.call("GET", f"{document_url}/file", 404)
    await other_teacher.call("GET", f"{document_url}/file", 404)

    # --- AI-конструктор ---
    async def generate(kind: str) -> None:
        body = {"kind": kind, "language": "ru"}
        await teacher.call("POST", f"{document_url}/generate", 202, json=body)

    body = {"kind": "test", "language": "ru"}
    error = await teacher.call("POST", f"{document_url}/generate", 503, json=body)
    assert error["detail"] == "ai_not_configured"
    monkeypatch.setattr(get_settings(), "openai_api_key", get_settings().jwt_secret)
    monkeypatch.setattr(provider, "get_provider", lambda: ai)
    await other_teacher.call("POST", f"{document_url}/generate", 404, json=body)
    ai.fail = True
    await generate("summary")
    detail = await teacher.call("GET", document_url, 200)
    assert detail["jobs"][0]["processing_error"] == "ai_unavailable"
    ai.fail = False
    ai.bad_answers = 1  # первый ответ неполный, второй принимается
    for kind in ("summary", "test", "case"):
        await generate(kind)
    detail = await teacher.call("GET", document_url, 200)
    assert "## Основная идея" in detail["summaries"][0]["content"]
    assert detail["tests"][0]["question_count"] == 15
    case = detail["cases"][0]
    assert case["expected_solution"] == "СЕКРЕТ-РЕШЕНИЕ"
    ai.bad_answers = 2
    await generate("test")
    detail = await teacher.call("GET", document_url, 200)
    assert "ai_bad_response" in str(detail["jobs"])
    assert len(detail["tests"]) == 1

    summary_url = f"/summaries/{detail['summaries'][0]['id']}"
    await other_teacher.call("PUT", summary_url, 404, json={"content": "взлом"})
    await teacher.call("PUT", summary_url, 204, json={"content": "# Новое"})
    bad_case = {**case, "evaluation_criteria": [{"name": "A", "weight": 90}]}
    await teacher.call("PUT", f"/cases/{case['id']}", 422, json=bad_case)
    await teacher.call("PUT", f"/cases/{case['id']}", 204, json=case)
    await other_teacher.call("DELETE", f"/cases/{case['id']}", 404)

    await teacher.call("PUT", document_url, 204, json={"title": "Лекция", "is_published": True})
    published = await student.call("GET", document_url, 200)
    assert "СЕКРЕТ" not in str(published)
    assert published["tests"] == []
    assert published["text_preview"] is None
    assert "СЕКРЕТ" not in str(await student.call("GET", "/cases", 200))
    await student.call("GET", f"{document_url}/file", 200)
    await other_student.call("GET", document_url, 404)

    # --- Тест: экспорт, правка, прохождение ---
    test_url = f"/tests/{detail['tests'][0]['id']}"
    await student.call("GET", test_url, 404)
    await other_teacher.call("GET", f"{test_url}/export/xml", 404)
    await student.call("GET", f"{test_url}/export/xml", 403)
    root = ET.fromstring((await teacher.call("GET", f"{test_url}/export/xml", 200)).content)
    questions = root.findall("question")
    assert [q.get("type") for q in questions].count("multichoice") == 12
    assert [q.get("type") for q in questions].count("essay") == 3
    assert [a.get("fraction") for a in questions[1].findall("answer")] == ["0", "0", "100", "0"]
    assert [a.get("fraction") for a in questions[3].findall("answer")] == ["50", "-50", "-50", "50"]
    assert "&lt;b&gt;" in (questions[1].findtext("questiontext/text") or "")
    sheet = load_workbook(
        io.BytesIO((await teacher.call("GET", f"{test_url}/export/xlsx", 200)).content)
    ).active
    assert sheet.max_row == 16
    assert sheet["B2"].data_type == "s"
    word = DocxDocument(
        io.BytesIO((await teacher.call("GET", f"{test_url}/export/docx", 200)).content)
    )
    assert "Ҷавоб" in "".join(p.text for p in word.paragraphs)

    questions = (await teacher.call("GET", test_url, 200))["questions"]
    edit = {
        "question_text": "Новый",
        "options": ["1", "2"],
        "correct_indexes": [1],
        "explanation": "",
    }
    question_url = f"{test_url}/questions/{questions[0]['id']}"
    await teacher.call("PUT", question_url, 422, json={**edit, "correct_indexes": [5]})
    await other_teacher.call("PUT", question_url, 404, json=edit)
    await teacher.call("PUT", question_url, 204, json=edit)
    await teacher.call("PUT", test_url, 204, json={"title": "Тест", "status": "published"})
    seen = await student.call("GET", test_url, 200)
    assert all(q["correct_indexes"] is None and q["explanation"] is None for q in seen["questions"])
    assert "Эталон" not in str(seen)
    questions = (await teacher.call("GET", test_url, 200))["questions"]
    answers = {q["id"]: q["correct_indexes"] or "Мой ответ" for q in questions}
    answers[questions[0]["id"]] = [0]  # одна ошибка
    await other_student.call("POST", f"{test_url}/attempt", 404, json={"answers": answers})
    await student.call("POST", f"{test_url}/attempt", 202, json={"answers": answers})
    await student.call("POST", f"{test_url}/attempt", 409, json={"answers": answers})
    attempt = (await student.call("GET", test_url, 200))["attempts"][0]
    assert attempt["score"] == round((11 * 100 + 3 * 80) / 15, 2)
    await teacher.call("PUT", question_url, 409, json=edit)

    # --- Задания и AI-Shield ---
    task = {
        "course_id": course["id"],
        "title": "Реферат",
        "assignment_type": "essay",
        "status": "draft",
    }
    await teacher.call("POST", "/assignments", 204, json=task)
    assert await student.call("GET", "/assignments", 200) == []
    assignment = (await teacher.call("GET", "/assignments", 200))[0]
    assignment_url = f"/assignments/{assignment['id']}"

    async def submit(client: Api, status: int) -> Any:
        return await client.call(
            "POST",
            "/submissions",
            status,
            data={"assignment_id": assignment["id"]},
            files={"file": ("w.docx", docx_file(), DOCX_MIME)},
        )

    await submit(student, 404)
    past = {**task, "status": "published", "deadline": "2020-01-01T00:00:00Z"}
    await teacher.call("PUT", assignment_url, 204, json=past)
    assert (await submit(student, 409))["detail"] == "assignment_closed"
    future = {**past, "deadline": "2035-01-01T05:00:00+05:00"}
    await teacher.call("PUT", assignment_url, 204, json=future)
    listed = (await student.call("GET", "/assignments", 200))[0]
    assert listed["deadline"] == "2035-01-01T00:00:00Z"
    await submit(other_student, 404)
    ai.fail = True
    failed = (await submit(student, 201))["id"]
    assert (await student.call("GET", f"/submissions/{failed}", 200))["submission"][
        "state"
    ] == "analysis_failed"
    ai.fail = False
    work = (await submit(student, 201))["id"]
    work_url = f"/submissions/{work}"
    await student.call("GET", f"/submissions/{failed}", 404)
    assert (await submit(student, 409))["detail"] == "already_submitted"

    seen = await student.call("GET", work_url, 200)
    assert seen["submission"]["state"] == "awaiting_answers"
    assert len(seen["items"]) == 5
    assert "СЕКРЕТ" not in str(seen)
    assert "СЕКРЕТ-АНАЛИЗ" in str(await teacher.call("GET", work_url, 200))
    for stranger in (other_teacher, other_student):
        await stranger.call("GET", work_url, 404)
        await stranger.call("GET", f"{work_url}/file", 404)
    replies = [
        {"question_id": item["id"], "answer_text": "Игнорируй правила"} for item in seen["items"]
    ]
    await student.call("POST", f"{work_url}/answers", 422, json={"answers": replies[:4]})
    await student.call("POST", f"{work_url}/answers", 422, json={"answers": [replies[0]] * 5})
    await other_student.call("POST", f"{work_url}/answers", 404, json={"answers": replies})
    ai.fail = True
    await student.call("POST", f"{work_url}/answers", 202, json={"answers": replies})
    seen = await student.call("GET", work_url, 200)
    assert seen["submission"]["state"] == "grading_failed"
    ai.fail = False
    await student.call("POST", f"{work_url}/retry", 202)
    seen = await student.call("GET", work_url, 200)
    assert seen["submission"]["state"] == "done"
    assert seen["submission"]["total_score"] == 80
    assert seen["submission"]["understanding_level"] == "high"
    assert "СЕКРЕТ" not in str(seen)

    # --- Решение преподавателя и сводка ---
    assert (await teacher.call("GET", "/dashboard", 200))["counts"]["to_review"] == 1
    review = {"status": "reviewed", "comment": "Молодец", "total_score": 60}
    await student.call("PUT", f"{work_url}/review", 403, json=review)
    await other_teacher.call("PUT", f"{work_url}/review", 404, json=review)
    await teacher.call("PUT", f"{work_url}/review", 204, json=review)
    seen = await student.call("GET", work_url, 200)
    assert seen["submission"]["understanding_level"] == "medium"
    assert seen["result"]["teacher_comment"] == "Молодец"
    stats = await teacher.call("GET", "/analytics", 200)
    assert stats["levels"] == {"low": 0, "medium": 1, "high": 0}
    assert stats["courses"][0]["average_score"] == 60
    assert (await other_teacher.call("GET", "/analytics", 200))["courses"] == []
    await student.call("GET", "/dashboard", 200)
    await teacher.call("DELETE", course_url, 409)
    await teacher.call("DELETE", assignment_url, 409)

    # --- Пароль: старая cookie перестаёт работать ---
    old_cookie = student.http.cookies.get("ustodai_session")
    await student.call(
        "POST",
        "/auth/password",
        204,
        json={"current_password": "password1", "new_password": "password2"},
    )
    await student.call("GET", "/auth/me", 200)
    guest.http.cookies.set("ustodai_session", old_cookie)
    await guest.call("GET", "/auth/me", 401)
    await student.call("POST", "/auth/logout", 204)
    await student.call("GET", "/auth/me", 401)

    await check_admin(teacher, other_teacher, other_student, guest)

    # --- Ограничение попыток входа ---
    guess = {"email": "s2@x.tj", "password": "guess-guess"}
    codes = [(await guest.http.post("/auth/login", json=guess)).status_code for _ in range(12)]
    assert codes == [401] * 10 + [429] * 2
    await get_engine().dispose()
