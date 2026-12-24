"""Задания, работы студентов и AI-Shield."""

from typing import Annotated

from fastapi import APIRouter, BackgroundTasks, Form, UploadFile
from fastapi.responses import FileResponse
from sqlalchemy import Row, Select, delete, exists, func, select
from sqlalchemy.ext.asyncio import AsyncSession

from app.ai.provider import ai_configured
from app.core.database import SessionDep
from app.core.errors import ApiError, not_found
from app.core.security import CurrentUser, Student, Teacher, ai_limiter, upload_limiter
from app.models import (
    Assignment,
    Course,
    StudentAnswer,
    Submission,
    User,
    VerificationQuestion,
    VerificationResult,
    utcnow,
)
from app.schemas.api import (
    AnswersIn,
    AssignmentIn,
    AssignmentOut,
    ResultOut,
    ReviewIn,
    SubmissionDetail,
    SubmissionOut,
    VerificationItemOut,
)
from app.services.access import own, visible_assignments, visible_submissions
from app.services.files import delete_file, save_upload, send_file
from app.services.jobs import level_for, run_analysis, run_assessment

router = APIRouter(tags=["works"])


# --- Задания ---
@router.get("/assignments")
async def list_assignments(user: CurrentUser, session: SessionDep) -> list[AssignmentOut]:
    count = (
        select(func.count())
        .where(Submission.assignment_id == Assignment.id)
        .correlate(Assignment)
        .scalar_subquery()
    )
    mine = (
        select(Submission.id)
        .where(Submission.assignment_id == Assignment.id, Submission.student_id == user.id)
        .limit(1)
        .correlate(Assignment)
        .scalar_subquery()
    )
    rows = await session.execute(
        select(Assignment, Course.title, count, mine)
        .join(Course, Course.id == Assignment.course_id)
        .where(visible_assignments(user))
        .order_by(Assignment.created_at.desc())
    )
    return [
        AssignmentOut(
            id=item.id,
            course_id=item.course_id,
            course_title=course_title,
            title=item.title,
            description=item.description,
            assignment_type=item.assignment_type,
            deadline=item.deadline,
            status=item.status,
            created_at=item.created_at,
            submission_count=submission_count if user.role == "teacher" else 0,
            my_submission_id=my_id,
        )
        for item, course_title, submission_count, my_id in rows
    ]


def _assignment_values(data: AssignmentIn) -> dict[str, object]:
    values = data.model_dump()
    if data.deadline:
        values["deadline"] = data.deadline.replace(tzinfo=None)
    return values


@router.post("/assignments", status_code=204)
async def create_assignment(data: AssignmentIn, user: Teacher, session: SessionDep) -> None:
    await own(session, Course, data.course_id, user)
    session.add(Assignment(teacher_id=user.id, **_assignment_values(data)))
    await session.commit()


@router.put("/assignments/{assignment_id}", status_code=204)
async def update_assignment(
    assignment_id: str, data: AssignmentIn, user: Teacher, session: SessionDep
) -> None:
    assignment = await own(session, Assignment, assignment_id, user)
    await own(session, Course, data.course_id, user)
    if data.course_id != assignment.course_id and await session.scalar(
        select(Submission.id).where(Submission.assignment_id == assignment_id).limit(1)
    ):
        raise ApiError(409, "has_submissions")
    for key, value in _assignment_values(data).items():
        setattr(assignment, key, value)
    await session.commit()


@router.delete("/assignments/{assignment_id}", status_code=204)
async def delete_assignment(assignment_id: str, user: Teacher, session: SessionDep) -> None:
    assignment = await own(session, Assignment, assignment_id, user)
    if await session.scalar(
        select(Submission.id).where(Submission.assignment_id == assignment_id).limit(1)
    ):
        raise ApiError(409, "has_submissions")
    await session.delete(assignment)
    await session.commit()


# --- Работы ---
type SubmissionRow = tuple[Submission, Assignment, str, str, VerificationResult | None, bool]


def _submissions(user: User) -> Select[SubmissionRow]:
    answered = exists(
        select(StudentAnswer.id)
        .join(VerificationQuestion)
        .where(VerificationQuestion.submission_id == Submission.id)
    )
    return (
        select(Submission, Assignment, Course.title, User.full_name, VerificationResult, answered)
        .join(Assignment, Assignment.id == Submission.assignment_id)
        .join(Course, Course.id == Assignment.course_id)
        .join(User, User.id == Submission.student_id)
        .outerjoin(VerificationResult, VerificationResult.submission_id == Submission.id)
        .where(visible_submissions(user))
        .order_by(Submission.created_at.desc())
    )


def submission_state(status: str, answered: bool, has_result: bool) -> str:
    if has_result:
        return "done"
    if status == "failed":
        return "grading_failed" if answered else "analysis_failed"
    if status == "completed" and not answered:
        return "awaiting_answers"
    return "grading" if answered else "analysing"


def _submission_out(row: Row[SubmissionRow]) -> SubmissionOut:
    submission, assignment, course_title, student_name, result, answered = row
    return SubmissionOut(
        id=submission.id,
        assignment_id=assignment.id,
        assignment_title=assignment.title,
        course_id=assignment.course_id,
        course_title=course_title,
        student_name=student_name,
        file_type=submission.file_type,
        state=submission_state(submission.processing_status, answered, result is not None),
        error=submission.processing_error,
        total_score=result.total_score if result else None,
        understanding_level=result.understanding_level if result else None,
        review_status=result.teacher_review_status if result else None,
        created_at=submission.created_at,
    )


async def _submission(session: AsyncSession, submission_id: str, user: User) -> Row[SubmissionRow]:
    row = (await session.execute(_submissions(user).where(Submission.id == submission_id))).first()
    if row is None:
        raise not_found()
    return row


@router.get("/submissions")
async def list_submissions(user: CurrentUser, session: SessionDep) -> list[SubmissionOut]:
    return [_submission_out(row) for row in await session.execute(_submissions(user))]


@router.post("/submissions", status_code=201)
async def upload_submission(
    file: UploadFile,
    assignment_id: Annotated[str, Form()],
    background: BackgroundTasks,
    user: Student,
    session: SessionDep,
) -> dict[str, str]:
    assignment = await session.scalar(
        select(Assignment).where(Assignment.id == assignment_id, visible_assignments(user))
    )
    if assignment is None:
        raise not_found()
    if assignment.status != "published" or (assignment.deadline and assignment.deadline < utcnow()):
        raise ApiError(409, "assignment_closed")
    previous = (
        await session.execute(_submissions(user).where(Submission.assignment_id == assignment_id))
    ).first()
    # Заменить работу можно, только если анализ не удался: иначе можно подбирать вопросы
    if previous and _submission_out(previous).state != "analysis_failed":
        raise ApiError(409, "already_submitted")
    upload_limiter.check(user.id)
    ai_limiter.check(user.id)
    path, file_type, text = await save_upload(file, "submissions")
    if previous:
        await session.execute(delete(Submission).where(Submission.id == previous[0].id))
    submission = Submission(
        assignment_id=assignment_id,
        student_id=user.id,
        file_path=path,
        file_type=file_type,
        extracted_text=text,
    )
    session.add(submission)
    try:
        await session.commit()
    except Exception:
        await delete_file(path)
        raise
    if previous:
        await delete_file(previous[0].file_path)
    background.add_task(run_analysis, submission.id)
    return {"id": submission.id}


@router.get("/submissions/{submission_id}")
async def get_submission(
    submission_id: str, user: CurrentUser, session: SessionDep
) -> SubmissionDetail:
    row = await _submission(session, submission_id, user)
    submission, result = row[0], row[4]
    is_teacher = user.role == "teacher"
    rows = await session.execute(
        select(VerificationQuestion, StudentAnswer)
        .outerjoin(StudentAnswer)
        .where(VerificationQuestion.submission_id == submission_id)
        .order_by(VerificationQuestion.position)
    )
    items = []
    for question, answer in rows:
        item = VerificationItemOut(
            id=question.id,
            position=question.position,
            question_text=question.question_text,
            difficulty=question.difficulty,
            answer_text=answer.answer_text if answer else None,
            score=answer.score if answer else None,
            feedback=answer.feedback if answer else None,
        )
        if is_teacher:
            item.expected_answer = question.expected_answer
            item.evaluation_criteria = question.evaluation_criteria
        items.append(item)
    return SubmissionDetail(
        submission=_submission_out(row),
        # Анализ подсказывает ответы, поэтому студенту он не отдаётся
        analysis=submission.analysis if is_teacher else None,
        items=items,
        result=ResultOut.model_validate(result) if result else None,
    )


@router.get("/submissions/{submission_id}/file")
async def download_submission(
    submission_id: str, user: CurrentUser, session: SessionDep
) -> FileResponse:
    submission, assignment, _, student_name, *_ = await _submission(session, submission_id, user)
    return send_file(
        submission.file_path, submission.file_type, f"{student_name} - {assignment.title}"
    )


async def _start(session: AsyncSession, submission: Submission, user: User) -> None:
    if not ai_configured():
        raise ApiError(503, "ai_not_configured")
    ai_limiter.check(user.id)
    submission.processing_status = "pending"
    submission.processing_error = None


@router.post("/submissions/{submission_id}/answers", status_code=202)
async def submit_answers(
    submission_id: str,
    data: AnswersIn,
    background: BackgroundTasks,
    user: Student,
    session: SessionDep,
) -> None:
    row = await _submission(session, submission_id, user)
    if _submission_out(row).state != "awaiting_answers":
        raise ApiError(409, "already_submitted")
    question_ids = set(
        await session.scalars(
            select(VerificationQuestion.id).where(
                VerificationQuestion.submission_id == submission_id
            )
        )
    )
    if {answer.question_id for answer in data.answers} != question_ids:
        raise ApiError(422, "validation_error")
    await _start(session, row[0], user)
    for answer in data.answers:
        session.add(
            StudentAnswer(
                verification_question_id=answer.question_id,
                student_id=user.id,
                answer_text=answer.answer_text,
            )
        )
    await session.commit()
    background.add_task(run_assessment, submission_id)


@router.post("/submissions/{submission_id}/retry", status_code=202)
async def retry_submission(
    submission_id: str, background: BackgroundTasks, user: CurrentUser, session: SessionDep
) -> None:
    row = await _submission(session, submission_id, user)
    state = _submission_out(row).state
    if state not in ("analysis_failed", "grading_failed"):
        raise ApiError(409, "conflict")
    await _start(session, row[0], user)
    await session.commit()
    background.add_task(
        run_analysis if state == "analysis_failed" else run_assessment, submission_id
    )


@router.put("/submissions/{submission_id}/review", status_code=204)
async def review_submission(
    submission_id: str, data: ReviewIn, user: Teacher, session: SessionDep
) -> None:
    result = (await _submission(session, submission_id, user))[4]
    if result is None:
        raise ApiError(409, "conflict")
    result.teacher_review_status = data.status
    result.teacher_comment = data.comment or None
    result.total_score = data.total_score
    result.understanding_level = level_for(data.total_score)
    await session.commit()
