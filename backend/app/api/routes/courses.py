"""Курсы и их студенты."""

from fastapi import APIRouter
from sqlalchemy import Select, delete, func, select
from sqlalchemy.ext.asyncio import AsyncSession

from app.core.database import SessionDep
from app.core.errors import ApiError, not_found
from app.core.security import CurrentUser, Teacher
from app.models import Assignment, Course, CourseStudent, Document, Submission, User
from app.schemas.api import AddStudentIn, CourseIn, CourseOut, CourseStudentOut
from app.services.access import enrolled, own
from app.services.files import delete_file

router = APIRouter(prefix="/courses", tags=["courses"])


def _visible(user: User) -> Select[tuple[Course, str, int]]:
    count = (
        select(func.count())
        .where(CourseStudent.course_id == Course.id)
        .correlate(Course)
        .scalar_subquery()
    )
    rule = Course.teacher_id == user.id if user.role == "teacher" else enrolled(Course.id, user)
    return (
        select(Course, User.full_name, count)
        .join(User, User.id == Course.teacher_id)
        .where(rule)
        .order_by(Course.created_at.desc())
    )


def _out(course: Course, teacher_name: str, student_count: int) -> CourseOut:
    return CourseOut(
        id=course.id,
        title=course.title,
        description=course.description,
        language=course.language,
        created_at=course.created_at,
        teacher_name=teacher_name,
        student_count=student_count,
    )


async def _get(session: AsyncSession, course_id: str, user: User) -> CourseOut:
    row = (await session.execute(_visible(user).where(Course.id == course_id))).first()
    if row is None:
        raise not_found()
    return _out(*row)


@router.get("")
async def list_courses(user: CurrentUser, session: SessionDep) -> list[CourseOut]:
    return [_out(*row) for row in await session.execute(_visible(user))]


@router.post("", status_code=201)
async def create_course(data: CourseIn, user: Teacher, session: SessionDep) -> CourseOut:
    course = Course(teacher_id=user.id, **data.model_dump())
    session.add(course)
    await session.commit()
    return _out(course, user.full_name, 0)


@router.get("/{course_id}")
async def get_course(course_id: str, user: CurrentUser, session: SessionDep) -> CourseOut:
    return await _get(session, course_id, user)


@router.put("/{course_id}")
async def update_course(
    course_id: str, data: CourseIn, user: Teacher, session: SessionDep
) -> CourseOut:
    course = await own(session, Course, course_id, user)
    for key, value in data.model_dump().items():
        setattr(course, key, value)
    await session.commit()
    return await _get(session, course_id, user)


@router.delete("/{course_id}", status_code=204)
async def delete_course(course_id: str, user: Teacher, session: SessionDep) -> None:
    course = await own(session, Course, course_id, user)
    if await session.scalar(
        select(Submission.id).join(Assignment).where(Assignment.course_id == course.id).limit(1)
    ):
        raise ApiError(409, "has_submissions")
    files = (
        await session.scalars(select(Document.file_path).where(Document.course_id == course.id))
    ).all()
    await session.execute(delete(Course).where(Course.id == course.id))
    await session.commit()
    for path in files:
        await delete_file(path)


@router.get("/{course_id}/students")
async def list_students(
    course_id: str, user: Teacher, session: SessionDep
) -> list[CourseStudentOut]:
    await own(session, Course, course_id, user)
    rows = await session.execute(
        select(User, CourseStudent.joined_at)
        .join(CourseStudent, CourseStudent.student_id == User.id)
        .where(CourseStudent.course_id == course_id)
        .order_by(User.full_name)
    )
    return [
        CourseStudentOut(
            id=student.id, full_name=student.full_name, email=student.email, joined_at=joined_at
        )
        for student, joined_at in rows
    ]


@router.post("/{course_id}/students", status_code=204)
async def add_student(
    course_id: str, data: AddStudentIn, user: Teacher, session: SessionDep
) -> None:
    await own(session, Course, course_id, user)
    student_id = await session.scalar(
        select(User.id).where(User.email == data.email, User.role == "student")
    )
    if student_id is None:
        raise ApiError(404, "student_not_found")
    if await session.scalar(
        select(CourseStudent.id).where(
            CourseStudent.course_id == course_id, CourseStudent.student_id == student_id
        )
    ):
        raise ApiError(409, "already_enrolled")
    session.add(CourseStudent(course_id=course_id, student_id=student_id))
    await session.commit()


@router.delete("/{course_id}/students/{student_id}", status_code=204)
async def remove_student(
    course_id: str, student_id: str, user: Teacher, session: SessionDep
) -> None:
    await own(session, Course, course_id, user)
    await session.execute(
        delete(CourseStudent).where(
            CourseStudent.course_id == course_id, CourseStudent.student_id == student_id
        )
    )
    await session.commit()
