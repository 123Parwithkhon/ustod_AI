"""Тесты: редактирование, прохождение, экспорт."""

from typing import Any, Literal

from fastapi import APIRouter, BackgroundTasks, Response
from sqlalchemy import ColumnElement, func, select
from sqlalchemy.ext.asyncio import AsyncSession

from app.ai.provider import ai_configured
from app.ai.tasks import check_question
from app.core.database import SessionDep
from app.core.errors import ApiError, not_found
from app.core.security import CurrentUser, Student, Teacher, ai_limiter
from app.models import Course, Question, Test, TestAttempt, User
from app.schemas.api import (
    AttemptIn,
    AttemptOut,
    QuestionIn,
    QuestionOut,
    TestDetail,
    TestIn,
    TestOut,
)
from app.services.access import own, visible_tests
from app.services.export import EXPORTERS, content_disposition
from app.services.jobs import run_test_grading

router = APIRouter(prefix="/tests", tags=["tests"])


async def tests_for(
    session: AsyncSession, user: User, condition: ColumnElement[bool]
) -> list[TestOut]:
    questions = (
        select(func.count()).where(Question.test_id == Test.id).correlate(Test).scalar_subquery()
    )
    attempts = (
        select(func.count()).where(TestAttempt.test_id == Test.id).correlate(Test).scalar_subquery()
    )
    rows = await session.execute(
        select(Test, Course.title, questions, attempts, TestAttempt)
        .join(Course, Course.id == Test.course_id)
        .outerjoin(
            TestAttempt, (TestAttempt.test_id == Test.id) & (TestAttempt.student_id == user.id)
        )
        .where(visible_tests(user), condition)
        .order_by(Test.created_at.desc())
    )
    return [
        TestOut(
            id=test.id,
            title=test.title,
            description=test.description,
            status=test.status,
            course_id=test.course_id,
            course_title=course_title,
            document_id=test.document_id if user.role == "teacher" else None,
            question_count=question_count,
            attempt_count=attempt_count if user.role == "teacher" else 0,
            created_at=test.created_at,
            my_score=mine.score if mine else None,
            my_status=mine.processing_status if mine else None,
        )
        for test, course_title, question_count, attempt_count, mine in rows
    ]


def _question_out(question: Question, with_answers: bool) -> QuestionOut:
    out = QuestionOut(
        id=question.id,
        position=question.position,
        question_text=question.question_text,
        question_type=question.question_type,
        difficulty=question.difficulty,
        options=question.options or [],
    )
    if with_answers:
        out.explanation = question.explanation
        if isinstance(question.correct_answer, str):
            out.reference_answer = question.correct_answer
        else:
            out.correct_indexes = question.correct_answer
    return out


async def _questions(session: AsyncSession, test_id: str) -> list[Question]:
    return list(
        await session.scalars(
            select(Question).where(Question.test_id == test_id).order_by(Question.position)
        )
    )


async def _editable(session: AsyncSession, test_id: str, user: User) -> Test:
    """Вопросы нельзя менять, когда тест уже кто-то прошёл: баллы станут несравнимы."""
    test = await own(session, Test, test_id, user)
    if await session.scalar(select(TestAttempt.id).where(TestAttempt.test_id == test_id).limit(1)):
        raise ApiError(409, "test_has_attempts")
    return test


@router.get("")
async def list_tests(user: CurrentUser, session: SessionDep) -> list[TestOut]:
    return await tests_for(session, user, Test.id.is_not(None))


@router.get("/{test_id}")
async def get_test(test_id: str, user: CurrentUser, session: SessionDep) -> TestDetail:
    found = await tests_for(session, user, Test.id == test_id)
    if not found:
        raise not_found()
    is_teacher = user.role == "teacher"
    query = (
        select(TestAttempt, User.full_name)
        .join(User, User.id == TestAttempt.student_id)
        .where(TestAttempt.test_id == test_id)
        .order_by(TestAttempt.created_at.desc())
    )
    if not is_teacher:
        query = query.where(TestAttempt.student_id == user.id)
    return TestDetail(
        test=found[0],
        questions=[_question_out(q, is_teacher) for q in await _questions(session, test_id)],
        attempts=[
            AttemptOut(
                id=attempt.id,
                student_name=name,
                processing_status=attempt.processing_status,
                processing_error=attempt.processing_error,
                score=attempt.score,
                answers=attempt.answers,
                results=attempt.results,
                created_at=attempt.created_at,
            )
            for attempt, name in await session.execute(query)
        ],
    )


@router.put("/{test_id}", status_code=204)
async def update_test(test_id: str, data: TestIn, user: Teacher, session: SessionDep) -> None:
    test = await own(session, Test, test_id, user)
    if data.status == "published" and not await _questions(session, test_id):
        raise ApiError(409, "test_empty")
    for key, value in data.model_dump().items():
        setattr(test, key, value)
    await session.commit()


@router.delete("/{test_id}", status_code=204)
async def delete_test(test_id: str, user: Teacher, session: SessionDep) -> None:
    await session.delete(await _editable(session, test_id, user))
    await session.commit()


async def _question(session: AsyncSession, test_id: str, question_id: str) -> Question:
    question = await session.scalar(
        select(Question).where(Question.id == question_id, Question.test_id == test_id)
    )
    if question is None:
        raise not_found()
    return question


@router.put("/{test_id}/questions/{question_id}", status_code=204)
async def update_question(
    test_id: str, question_id: str, data: QuestionIn, user: Teacher, session: SessionDep
) -> None:
    await _editable(session, test_id, user)
    question = await _question(session, test_id, question_id)
    is_open = question.question_type == "open_answer"
    try:
        check_question(question.question_type, data.options, data.correct_indexes)
    except ValueError as error:
        raise ApiError(422, "bad_question") from error
    if is_open and not data.reference_answer:
        raise ApiError(422, "bad_question")
    question.question_text = data.question_text
    question.explanation = data.explanation
    question.options = None if is_open else list(data.options)
    question.correct_answer = data.reference_answer if is_open else sorted(data.correct_indexes)
    await session.commit()


@router.delete("/{test_id}/questions/{question_id}", status_code=204)
async def delete_question(
    test_id: str, question_id: str, user: Teacher, session: SessionDep
) -> None:
    test = await _editable(session, test_id, user)
    question = await _question(session, test_id, question_id)
    if test.status == "published" and len(await _questions(session, test_id)) == 1:
        raise ApiError(409, "test_empty")
    await session.delete(question)
    await session.commit()


@router.get("/{test_id}/export/{export_format}")
async def export_test(
    test_id: str, export_format: Literal["xml", "docx", "xlsx"], user: Teacher, session: SessionDep
) -> Response:
    test = await own(session, Test, test_id, user)
    language = await session.scalar(select(Course.language).where(Course.id == test.course_id))
    exporter, media_type = EXPORTERS[export_format]
    return Response(
        exporter(test, await _questions(session, test_id), language or "ru"),
        media_type=media_type,
        headers={"Content-Disposition": content_disposition(f"{test.title}.{export_format}")},
    )


@router.post("/{test_id}/attempt", status_code=202)
async def submit_attempt(
    test_id: str,
    data: AttemptIn,
    background: BackgroundTasks,
    user: Student,
    session: SessionDep,
) -> None:
    if not await tests_for(session, user, Test.id == test_id):
        raise not_found()
    if await session.scalar(
        select(TestAttempt.id).where(
            TestAttempt.test_id == test_id, TestAttempt.student_id == user.id
        )
    ):
        raise ApiError(409, "already_submitted")
    questions = await _questions(session, test_id)
    answers: dict[str, Any] = {}
    for question in questions:
        given = data.answers.get(question.id)
        if question.question_type == "open_answer":
            answers[question.id] = given if isinstance(given, str) else ""
        else:
            answers[question.id] = sorted(set(given)) if isinstance(given, list) else []
    has_open_answers = any(isinstance(value, str) and value for value in answers.values())
    if has_open_answers and not ai_configured():
        raise ApiError(503, "ai_not_configured")
    ai_limiter.check(user.id)
    attempt = TestAttempt(test_id=test_id, student_id=user.id, answers=answers)
    session.add(attempt)
    await session.commit()
    background.add_task(run_test_grading, attempt.id)


@router.post("/{test_id}/attempt/retry", status_code=202)
async def retry_grading(
    test_id: str, background: BackgroundTasks, user: Student, session: SessionDep
) -> None:
    """Повторяет только проверку. Ответы остаются прежними."""
    attempt = await session.scalar(
        select(TestAttempt).where(
            TestAttempt.test_id == test_id,
            TestAttempt.student_id == user.id,
            TestAttempt.processing_status == "failed",
        )
    )
    if attempt is None:
        raise not_found()
    ai_limiter.check(user.id)
    attempt.processing_status = "pending"
    await session.commit()
    background.add_task(run_test_grading, attempt.id)
