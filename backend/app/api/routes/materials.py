"""Лекции, AI-генерация, конспекты и практические кейсы."""

from typing import Annotated

from fastapi import APIRouter, BackgroundTasks, Form, UploadFile
from fastapi.responses import FileResponse
from sqlalchemy import Select, delete, func, select

from app.ai.provider import ai_configured
from app.api.routes.tests import tests_for
from app.core.database import SessionDep
from app.core.errors import ApiError, not_found
from app.core.security import CurrentUser, Teacher, ai_limiter, upload_limiter
from app.models import (
    Course,
    Document,
    GenerationJob,
    Language,
    PracticalCase,
    Summary,
    Test,
    User,
)
from app.schemas.api import (
    CaseIn,
    CaseOut,
    DocumentDetail,
    DocumentIn,
    DocumentOut,
    GenerateIn,
    JobOut,
    SummaryIn,
    SummaryOut,
)
from app.schemas.common import Title
from app.services.access import own, own_summary, visible_documents
from app.services.files import delete_file, save_upload, send_file
from app.services.jobs import run_generation

router = APIRouter(tags=["materials"])


def _documents(user: User) -> Select[tuple[Document, str]]:
    return (
        select(Document, Course.title)
        .join(Course, Course.id == Document.course_id)
        .where(visible_documents(user))
        .order_by(Document.created_at.desc())
    )


def _document_out(document: Document, course_title: str) -> DocumentOut:
    return DocumentOut(
        id=document.id,
        course_id=document.course_id,
        course_title=course_title,
        title=document.title,
        file_type=document.file_type,
        original_language=document.original_language,
        is_published=document.is_published,
        created_at=document.created_at,
    )


def _case_out(case: PracticalCase, document_title: str, user: User) -> CaseOut:
    return CaseOut(
        id=case.id,
        document_id=case.document_id,
        document_title=document_title,
        title=case.title,
        description=case.description,
        expected_solution=case.expected_solution if user.role == "teacher" else None,
        evaluation_criteria=case.evaluation_criteria,
        created_at=case.created_at,
    )


@router.get("/documents")
async def list_documents(user: CurrentUser, session: SessionDep) -> list[DocumentOut]:
    return [_document_out(*row) for row in await session.execute(_documents(user))]


@router.post("/documents", status_code=201)
async def upload_document(
    file: UploadFile,
    title: Annotated[Title, Form()],
    course_id: Annotated[str, Form()],
    original_language: Annotated[Language, Form()],
    user: Teacher,
    session: SessionDep,
) -> DocumentOut:
    course = await own(session, Course, course_id, user)
    upload_limiter.check(user.id)
    path, file_type, text = await save_upload(file, "documents")
    document = Document(
        teacher_id=user.id,
        course_id=course.id,
        title=title,
        file_path=path,
        file_type=file_type,
        original_language=original_language,
        extracted_text=text,
        processing_status="completed",
    )
    session.add(document)
    try:
        await session.commit()
    except Exception:
        await delete_file(path)
        raise
    return _document_out(document, course.title)


@router.get("/documents/{document_id}")
async def get_document(document_id: str, user: CurrentUser, session: SessionDep) -> DocumentDetail:
    row = (await session.execute(_documents(user).where(Document.id == document_id))).first()
    if row is None:
        raise not_found()
    document = row[0]
    is_teacher = user.role == "teacher"
    summaries = await session.scalars(
        select(Summary)
        .where(Summary.document_id == document_id)
        .order_by(Summary.created_at.desc())
    )
    cases = await session.scalars(
        select(PracticalCase)
        .where(PracticalCase.document_id == document_id)
        .order_by(PracticalCase.created_at.desc())
    )
    jobs = (
        await session.scalars(
            select(GenerationJob)
            .where(GenerationJob.document_id == document_id)
            .order_by(GenerationJob.created_at.desc())
            .limit(5)
        )
        if is_teacher
        else []
    )
    preview = (
        await session.scalar(
            select(func.left(Document.extracted_text, 3000)).where(Document.id == document_id)
        )
        if is_teacher
        else None
    )
    return DocumentDetail(
        document=_document_out(*row),
        text_preview=preview,
        summaries=[SummaryOut.model_validate(item) for item in summaries],
        cases=[_case_out(item, document.title, user) for item in cases],
        tests=await tests_for(session, user, Test.document_id == document_id),
        jobs=[JobOut.model_validate(job) for job in jobs],
        ai_configured=ai_configured(),
    )


@router.put("/documents/{document_id}", status_code=204)
async def update_document(
    document_id: str, data: DocumentIn, user: Teacher, session: SessionDep
) -> None:
    document = await own(session, Document, document_id, user)
    document.title = data.title
    document.is_published = data.is_published
    await session.commit()


@router.delete("/documents/{document_id}", status_code=204)
async def delete_document(document_id: str, user: Teacher, session: SessionDep) -> None:
    document = await own(session, Document, document_id, user)
    await session.execute(delete(Document).where(Document.id == document_id))
    await session.commit()
    await delete_file(document.file_path)


@router.get("/documents/{document_id}/file")
async def download_document(
    document_id: str, user: CurrentUser, session: SessionDep
) -> FileResponse:
    document = await session.scalar(
        select(Document).where(Document.id == document_id, visible_documents(user))
    )
    if document is None:
        raise not_found()
    return send_file(document.file_path, document.file_type, document.title)


@router.post("/documents/{document_id}/generate", status_code=202)
async def generate_material(
    document_id: str,
    data: GenerateIn,
    background: BackgroundTasks,
    user: Teacher,
    session: SessionDep,
) -> JobOut:
    await own(session, Document, document_id, user)
    if not ai_configured():
        raise ApiError(503, "ai_not_configured")
    if await session.scalar(
        select(GenerationJob.id).where(
            GenerationJob.document_id == document_id,
            GenerationJob.kind == data.kind,
            GenerationJob.processing_status.in_(["pending", "processing"]),
        )
    ):
        raise ApiError(409, "already_running")
    ai_limiter.check(user.id)
    job = GenerationJob(document_id=document_id, kind=data.kind, language=data.language)
    session.add(job)
    await session.commit()
    background.add_task(run_generation, job.id)
    return JobOut.model_validate(job)


@router.put("/summaries/{summary_id}", status_code=204)
async def update_summary(
    summary_id: str, data: SummaryIn, user: Teacher, session: SessionDep
) -> None:
    summary = await own_summary(session, summary_id, user)
    summary.content = data.content
    await session.commit()


@router.delete("/summaries/{summary_id}", status_code=204)
async def delete_summary(summary_id: str, user: Teacher, session: SessionDep) -> None:
    await session.delete(await own_summary(session, summary_id, user))
    await session.commit()


@router.get("/cases")
async def list_cases(user: CurrentUser, session: SessionDep) -> list[CaseOut]:
    rows = await session.execute(
        select(PracticalCase, Document.title)
        .join(Document)
        .where(visible_documents(user))
        .order_by(PracticalCase.created_at.desc())
    )
    return [_case_out(case, title, user) for case, title in rows]


@router.put("/cases/{case_id}", status_code=204)
async def update_case(case_id: str, data: CaseIn, user: Teacher, session: SessionDep) -> None:
    case = await own(session, PracticalCase, case_id, user)
    for key, value in data.model_dump().items():
        setattr(case, key, value)
    await session.commit()


@router.delete("/cases/{case_id}", status_code=204)
async def delete_case(case_id: str, user: Teacher, session: SessionDep) -> None:
    await session.delete(await own(session, PracticalCase, case_id, user))
    await session.commit()
