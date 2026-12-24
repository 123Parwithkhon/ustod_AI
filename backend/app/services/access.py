"""Права доступа. Заменяет RLS: каждая запись ищется вместе с её владельцем."""

from typing import Any

from sqlalchemy import ColumnElement, select
from sqlalchemy.ext.asyncio import AsyncSession

from app.core.errors import not_found
from app.models import (
    Assignment,
    Course,
    CourseStudent,
    Document,
    PracticalCase,
    Submission,
    Summary,
    Test,
    User,
)

Owned = Course | Document | Test | PracticalCase | Assignment


async def own[T: Owned](session: AsyncSession, model: type[T], item_id: str, teacher: User) -> T:
    """Запись преподавателя или 404."""
    item = await session.scalar(
        select(model).where(model.id == item_id, model.teacher_id == teacher.id)
    )
    if item is None:
        raise not_found()
    return item


async def own_summary(session: AsyncSession, summary_id: str, teacher: User) -> Summary:
    item = await session.scalar(
        select(Summary)
        .join(Document)
        .where(Summary.id == summary_id, Document.teacher_id == teacher.id)
    )
    if item is None:
        raise not_found()
    return item


def enrolled(course_id: Any, student: User) -> ColumnElement[bool]:  # noqa: ANN401
    """Условие: студент записан на курс."""
    return course_id.in_(
        select(CourseStudent.course_id).where(CourseStudent.student_id == student.id)
    )


def visible_documents(user: User) -> ColumnElement[bool]:
    if user.role == "teacher":
        return Document.teacher_id == user.id
    return enrolled(Document.course_id, user) & Document.is_published.is_(True)


def visible_tests(user: User) -> ColumnElement[bool]:
    if user.role == "teacher":
        return Test.teacher_id == user.id
    return enrolled(Test.course_id, user) & (Test.status == "published")


def visible_assignments(user: User) -> ColumnElement[bool]:
    if user.role == "teacher":
        return Assignment.teacher_id == user.id
    return enrolled(Assignment.course_id, user) & (Assignment.status != "draft")


def visible_submissions(user: User) -> ColumnElement[bool]:
    """Запрос должен быть соединён с Assignment."""
    if user.role == "teacher":
        return Assignment.teacher_id == user.id
    return Submission.student_id == user.id
