"""Сводка для главной страницы и аналитика преподавателя."""

from fastapi import APIRouter
from sqlalchemy import func, select

from app.core.database import SessionDep
from app.core.security import CurrentUser, Teacher
from app.models import (
    Assignment,
    Course,
    CourseStudent,
    Document,
    Submission,
    Test,
    TestAttempt,
    User,
    VerificationResult,
)
from app.schemas.api import AnalyticsOut, CourseStat, DashboardOut
from app.services.access import enrolled, visible_documents, visible_tests

router = APIRouter(tags=["stats"])


@router.get("/dashboard")
async def dashboard(user: CurrentUser, session: SessionDep) -> DashboardOut:
    count = func.count
    if user.role == "teacher":
        queries = {
            "courses": select(count()).where(Course.teacher_id == user.id),
            "students": select(count(CourseStudent.student_id.distinct()))
            .join(Course)
            .where(Course.teacher_id == user.id),
            "materials": select(count(Document.id)).where(visible_documents(user)),
            "to_review": select(count(VerificationResult.id))
            .join(Submission, Submission.id == VerificationResult.submission_id)
            .join(Assignment, Assignment.id == Submission.assignment_id)
            .where(
                Assignment.teacher_id == user.id,
                VerificationResult.teacher_review_status == "pending",
            ),
        }
    elif user.role == "admin":
        queries = {
            "teachers": select(count()).where(User.role == "teacher"),
            "all_students": select(count()).where(User.role == "student"),
            "all_courses": select(count(Course.id)),
            "all_works": select(count(Submission.id)),
        }
    else:
        submitted = select(Submission.assignment_id).where(Submission.student_id == user.id)
        answered = select(TestAttempt.test_id).where(TestAttempt.student_id == user.id)
        queries = {
            "courses": select(count()).where(enrolled(Course.id, user)),
            "assignments": select(count()).where(
                enrolled(Assignment.course_id, user),
                Assignment.status == "published",
                Assignment.id.not_in(submitted),
            ),
            "tests": select(count()).where(visible_tests(user), Test.id.not_in(answered)),
            "to_answer": select(count(Submission.id)).where(
                Submission.student_id == user.id,
                Submission.processing_status == "completed",
                Submission.id.not_in(select(VerificationResult.submission_id)),
            ),
        }
    return DashboardOut(
        counts={key: await session.scalar(query) or 0 for key, query in queries.items()}
    )


@router.get("/analytics")
async def analytics(user: Teacher, session: SessionDep) -> AnalyticsOut:
    levels = await session.execute(
        select(VerificationResult.understanding_level, func.count())
        .join(Submission, Submission.id == VerificationResult.submission_id)
        .join(Assignment, Assignment.id == Submission.assignment_id)
        .where(Assignment.teacher_id == user.id)
        .group_by(VerificationResult.understanding_level)
    )
    works = {
        course_id: (number, average)
        for course_id, number, average in await session.execute(
            select(Assignment.course_id, func.count(), func.avg(VerificationResult.total_score))
            .join(Submission, Submission.assignment_id == Assignment.id)
            .join(VerificationResult, VerificationResult.submission_id == Submission.id)
            .where(Assignment.teacher_id == user.id)
            .group_by(Assignment.course_id)
        )
    }
    tests = {
        course_id: (number, average)
        for course_id, number, average in await session.execute(
            select(Test.course_id, func.count(), func.avg(TestAttempt.score))
            .join(TestAttempt, TestAttempt.test_id == Test.id)
            .where(Test.teacher_id == user.id, TestAttempt.score.is_not(None))
            .group_by(Test.course_id)
        )
    }
    courses = await session.scalars(
        select(Course).where(Course.teacher_id == user.id).order_by(Course.title)
    )
    return AnalyticsOut(
        levels={"low": 0, "medium": 0, "high": 0} | {level: number for level, number in levels},
        courses=[
            CourseStat(
                course_id=course.id,
                course_title=course.title,
                checked_works=works.get(course.id, (0, None))[0],
                average_score=works.get(course.id, (0, None))[1],
                test_attempts=tests.get(course.id, (0, None))[0],
                average_test_score=tests.get(course.id, (0, None))[1],
            )
            for course in courses
        ],
    )
