"""Таблицы базы. Источник истины: database/01_schema.sql, здесь его отражение."""

from datetime import UTC, datetime
from decimal import Decimal
from typing import Any, Literal
from uuid import uuid4

from sqlalchemy import JSON, Enum, ForeignKey, Numeric, String, Text
from sqlalchemy.orm import DeclarativeBase, Mapped, mapped_column

Role = Literal["teacher", "student", "admin"]
Language = Literal["ru", "tg"]
FileType = Literal["pdf", "docx"]
Status = Literal["pending", "processing", "completed", "failed"]
Difficulty = Literal["easy", "medium", "hard"]
QuestionType = Literal["single_choice", "multiple_choice", "open_answer"]
Kind = Literal["summary", "test", "case"]
Level = Literal["low", "medium", "high"]
TestStatus = Literal["draft", "published"]
AssignmentStatus = Literal["draft", "published", "closed"]
AssignmentType = Literal["essay", "coursework", "report", "other"]
ReviewStatus = Literal["pending", "reviewed", "flagged"]


def utcnow() -> datetime:
    """Текущее время UTC без пояса и микросекунд, как в колонках TIMESTAMP."""
    return datetime.now(UTC).replace(tzinfo=None, microsecond=0)


class Base(DeclarativeBase):
    type_annotation_map = {
        alias: Enum(*alias.__args__, native_enum=False, length=20)
        for alias in (
            Role,
            Language,
            FileType,
            Status,
            Difficulty,
            QuestionType,
            Kind,
            Level,
            TestStatus,
            AssignmentStatus,
            AssignmentType,
            ReviewStatus,
        )
    }

    id: Mapped[str] = mapped_column(
        String(36), primary_key=True, default=lambda: str(uuid4()), sort_order=-1
    )


class Created:
    created_at: Mapped[datetime] = mapped_column(default=utcnow)


class Processed:
    processing_status: Mapped[Status] = mapped_column(default="pending")
    processing_error: Mapped[str | None] = mapped_column(String(500))


class User(Created, Base):
    __tablename__ = "users"
    email: Mapped[str] = mapped_column(String(254))
    password_hash: Mapped[str] = mapped_column(String(255))
    full_name: Mapped[str] = mapped_column(String(200))
    role: Mapped[Role]
    preferred_language: Mapped[Language]
    is_active: Mapped[bool] = mapped_column(default=True)


class Course(Created, Base):
    __tablename__ = "courses"
    teacher_id: Mapped[str] = mapped_column(ForeignKey("users.id"))
    title: Mapped[str] = mapped_column(String(255))
    description: Mapped[str | None] = mapped_column(Text)
    language: Mapped[Language]


class CourseStudent(Base):
    __tablename__ = "course_students"
    course_id: Mapped[str] = mapped_column(ForeignKey("courses.id"))
    student_id: Mapped[str] = mapped_column(ForeignKey("users.id"))
    joined_at: Mapped[datetime] = mapped_column(default=utcnow)


class Document(Created, Processed, Base):
    __tablename__ = "documents"
    teacher_id: Mapped[str] = mapped_column(ForeignKey("users.id"))
    course_id: Mapped[str] = mapped_column(ForeignKey("courses.id"))
    title: Mapped[str] = mapped_column(String(255))
    file_path: Mapped[str] = mapped_column(String(500))
    file_type: Mapped[FileType]
    original_language: Mapped[Language]
    extracted_text: Mapped[str | None] = mapped_column(Text, deferred=True)
    is_published: Mapped[bool] = mapped_column(default=False)


class Summary(Created, Base):
    __tablename__ = "summaries"
    document_id: Mapped[str] = mapped_column(ForeignKey("documents.id"))
    content: Mapped[str] = mapped_column(Text)
    language: Mapped[Language]


class Test(Created, Base):
    __tablename__ = "tests"
    teacher_id: Mapped[str] = mapped_column(ForeignKey("users.id"))
    course_id: Mapped[str] = mapped_column(ForeignKey("courses.id"))
    document_id: Mapped[str | None] = mapped_column(ForeignKey("documents.id"))
    title: Mapped[str] = mapped_column(String(255))
    description: Mapped[str | None] = mapped_column(Text)
    status: Mapped[TestStatus] = mapped_column(default="draft")


class Question(Created, Base):
    __tablename__ = "questions"
    test_id: Mapped[str] = mapped_column(ForeignKey("tests.id"))
    position: Mapped[int]
    question_text: Mapped[str] = mapped_column(Text)
    question_type: Mapped[QuestionType]
    difficulty: Mapped[Difficulty]
    # none_as_null: для открытого вопроса нужен SQL NULL, а не JSON null
    options: Mapped[list[str] | None] = mapped_column(JSON(none_as_null=True))
    correct_answer: Mapped[list[int] | str] = mapped_column(JSON)
    explanation: Mapped[str | None] = mapped_column(Text)


class PracticalCase(Created, Base):
    __tablename__ = "practical_cases"
    document_id: Mapped[str] = mapped_column(ForeignKey("documents.id"))
    teacher_id: Mapped[str] = mapped_column(ForeignKey("users.id"))
    title: Mapped[str] = mapped_column(String(255))
    description: Mapped[str] = mapped_column(Text)
    expected_solution: Mapped[str] = mapped_column(Text)
    evaluation_criteria: Mapped[list[dict[str, Any]]] = mapped_column(JSON)


class Assignment(Created, Base):
    __tablename__ = "assignments"
    teacher_id: Mapped[str] = mapped_column(ForeignKey("users.id"))
    course_id: Mapped[str] = mapped_column(ForeignKey("courses.id"))
    title: Mapped[str] = mapped_column(String(255))
    description: Mapped[str | None] = mapped_column(Text)
    assignment_type: Mapped[AssignmentType]
    deadline: Mapped[datetime | None]
    status: Mapped[AssignmentStatus] = mapped_column(default="draft")


class Submission(Created, Processed, Base):
    __tablename__ = "submissions"
    assignment_id: Mapped[str] = mapped_column(ForeignKey("assignments.id"))
    student_id: Mapped[str] = mapped_column(ForeignKey("users.id"))
    file_path: Mapped[str] = mapped_column(String(500))
    file_type: Mapped[FileType]
    extracted_text: Mapped[str | None] = mapped_column(Text, deferred=True)
    analysis: Mapped[dict[str, Any] | None] = mapped_column(JSON(none_as_null=True))


class VerificationQuestion(Created, Base):
    __tablename__ = "verification_questions"
    submission_id: Mapped[str] = mapped_column(ForeignKey("submissions.id"))
    position: Mapped[int]
    question_text: Mapped[str] = mapped_column(Text)
    expected_answer: Mapped[str] = mapped_column(Text)
    evaluation_criteria: Mapped[list[str] | None] = mapped_column(JSON(none_as_null=True))
    difficulty: Mapped[Difficulty]


class StudentAnswer(Created, Base):
    __tablename__ = "student_answers"
    verification_question_id: Mapped[str] = mapped_column(ForeignKey("verification_questions.id"))
    student_id: Mapped[str] = mapped_column(ForeignKey("users.id"))
    answer_text: Mapped[str] = mapped_column(Text)
    score: Mapped[Decimal | None] = mapped_column(Numeric(5, 2))
    feedback: Mapped[str | None] = mapped_column(Text)


class VerificationResult(Created, Base):
    __tablename__ = "verification_results"
    submission_id: Mapped[str] = mapped_column(ForeignKey("submissions.id"))
    student_id: Mapped[str] = mapped_column(ForeignKey("users.id"))
    total_score: Mapped[Decimal] = mapped_column(Numeric(5, 2))
    understanding_level: Mapped[Level]
    ai_feedback: Mapped[str] = mapped_column(Text)
    strengths: Mapped[list[str] | None] = mapped_column(JSON)
    weaknesses: Mapped[list[str] | None] = mapped_column(JSON)
    recommendations: Mapped[list[str] | None] = mapped_column(JSON)
    teacher_review_status: Mapped[ReviewStatus] = mapped_column(default="pending")
    teacher_comment: Mapped[str | None] = mapped_column(Text)


class TestAttempt(Created, Processed, Base):
    __tablename__ = "test_attempts"
    test_id: Mapped[str] = mapped_column(ForeignKey("tests.id"))
    student_id: Mapped[str] = mapped_column(ForeignKey("users.id"))
    answers: Mapped[dict[str, Any]] = mapped_column(JSON)
    results: Mapped[dict[str, Any] | None] = mapped_column(JSON(none_as_null=True))
    score: Mapped[Decimal | None] = mapped_column(Numeric(5, 2))


class GenerationJob(Created, Processed, Base):
    __tablename__ = "generation_jobs"
    document_id: Mapped[str] = mapped_column(ForeignKey("documents.id"))
    kind: Mapped[Kind]
    language: Mapped[Language]
