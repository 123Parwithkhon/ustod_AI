"""Администрирование: аккаунты и курсы. Тексты работ и ответы студентов здесь не выдаются."""

from typing import Annotated

from fastapi import APIRouter, Query
from sqlalchemy import ColumnElement, func, or_, select
from sqlalchemy.ext.asyncio import AsyncSession

from app.core.database import SessionDep
from app.core.errors import ApiError, not_found
from app.core.security import Admin, hash_password
from app.models import (
    Assignment,
    Course,
    CourseStudent,
    Document,
    Role,
    Submission,
    Test,
    TestAttempt,
    User,
)
from app.schemas.api import (
    AdminCourseOut,
    AdminPasswordIn,
    AdminUserDetailOut,
    AdminUserIn,
    AdminUserOut,
    AdminUserPage,
    AdminUserPatch,
)

router = APIRouter(prefix="/admin", tags=["admin"])

PAGE_SIZE = 30


async def _get(session: AsyncSession, user_id: str) -> User:
    user = await session.get(User, user_id)
    if user is None:
        raise not_found()
    return user


async def _get_other(session: AsyncSession, user_id: str, admin: User) -> User:
    # Свой аккаунт закрыть нельзя: хотя бы один администратор всегда остаётся
    if user_id == admin.id:
        raise ApiError(409, "own_account")
    return await _get(session, user_id)


async def _count(session: AsyncSession, column: ColumnElement[str], user_id: str) -> int:
    return await session.scalar(select(func.count()).where(column == user_id)) or 0


async def _detail(session: AsyncSession, user: User) -> AdminUserDetailOut:
    if user.role == "teacher":
        courses = await _count(session, Course.teacher_id, user.id)
    else:
        courses = await _count(session, CourseStudent.student_id, user.id)
    works = await _count(session, Submission.student_id, user.id)
    attempts = await _count(session, TestAttempt.student_id, user.id)
    return AdminUserDetailOut(
        **AdminUserOut.model_validate(user).model_dump(),
        course_count=courses,
        work_count=works,
        attempt_count=attempts,
        has_data=bool(courses or works or attempts),
    )


@router.get("/users")
async def list_users(
    _: Admin,
    session: SessionDep,
    q: Annotated[str, Query(max_length=200)] = "",
    role: Role | None = None,
    page: Annotated[int, Query(ge=1, le=100_000)] = 1,
) -> AdminUserPage:
    rules: list[ColumnElement[bool]] = []
    if text := q.strip():
        rules.append(
            or_(
                User.full_name.contains(text, autoescape=True),
                User.email.contains(text, autoescape=True),
            )
        )
    if role:
        rules.append(User.role == role)
    total = await session.scalar(select(func.count()).select_from(User).where(*rules)) or 0
    users = await session.scalars(
        select(User)
        .where(*rules)
        .order_by(User.created_at.desc(), User.id)
        .limit(PAGE_SIZE)
        .offset((page - 1) * PAGE_SIZE)
    )
    return AdminUserPage(
        items=[AdminUserOut.model_validate(user) for user in users],
        total=total,
        page_count=max(1, -(-total // PAGE_SIZE)),
    )


@router.post("/users", status_code=201)
async def create_user(data: AdminUserIn, _: Admin, session: SessionDep) -> AdminUserOut:
    if await session.scalar(select(User.id).where(User.email == data.email)):
        raise ApiError(409, "email_taken")
    user = User(
        **data.model_dump(exclude={"password"}), password_hash=await hash_password(data.password)
    )
    session.add(user)
    await session.commit()
    return AdminUserOut.model_validate(user)


@router.get("/users/{user_id}")
async def get_user(user_id: str, _: Admin, session: SessionDep) -> AdminUserDetailOut:
    return await _detail(session, await _get(session, user_id))


@router.patch("/users/{user_id}", status_code=204)
async def update_user(
    user_id: str, data: AdminUserPatch, admin: Admin, session: SessionDep
) -> None:
    user = await _get_other(session, user_id, admin)
    if data.role and data.role != user.role:
        # Курсы и работы привязаны к роли, поэтому роль меняется только у пустого аккаунта
        if (await _detail(session, user)).has_data:
            raise ApiError(409, "user_has_data")
        user.role = data.role
    if data.full_name is not None:
        user.full_name = data.full_name
    if data.is_active is not None:
        user.is_active = data.is_active
    await session.commit()


@router.post("/users/{user_id}/password", status_code=204)
async def reset_password(
    user_id: str, data: AdminPasswordIn, admin: Admin, session: SessionDep
) -> None:
    user = await _get_other(session, user_id, admin)
    user.password_hash = await hash_password(data.new_password)
    await session.commit()


@router.delete("/users/{user_id}", status_code=204)
async def delete_user(user_id: str, admin: Admin, session: SessionDep) -> None:
    user = await _get_other(session, user_id, admin)
    if (await _detail(session, user)).has_data:
        raise ApiError(409, "user_has_data")
    await session.delete(user)
    await session.commit()


@router.get("/courses")
async def list_courses(_: Admin, session: SessionDep) -> list[AdminCourseOut]:
    def number(model: type[CourseStudent | Document | Test | Assignment]) -> ColumnElement[int]:
        return (
            select(func.count())
            .where(model.course_id == Course.id)
            .correlate(Course)
            .scalar_subquery()
        )

    rows = await session.execute(
        select(
            Course,
            User,
            number(CourseStudent),
            number(Document),
            number(Test),
            number(Assignment),
        )
        .join(User, User.id == Course.teacher_id)
        .order_by(Course.created_at.desc())
    )
    return [
        AdminCourseOut(
            id=course.id,
            title=course.title,
            language=course.language,
            created_at=course.created_at,
            teacher_id=teacher.id,
            teacher_name=teacher.full_name,
            student_count=students,
            material_count=materials,
            test_count=tests,
            assignment_count=assignments,
        )
        for course, teacher, students, materials, tests, assignments in rows
    ]
