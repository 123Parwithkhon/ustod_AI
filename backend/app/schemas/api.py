"""Тела запросов и ответов API."""

from typing import Annotated, Any, Literal, Self

from pydantic import BaseModel, EmailStr, Field, StringConstraints, model_validator

from app.models import (
    AssignmentStatus,
    AssignmentType,
    Difficulty,
    FileType,
    Kind,
    Language,
    Level,
    QuestionType,
    ReviewStatus,
    Role,
    Status,
    TestStatus,
)
from app.schemas.common import LongText, OptionalText, Out, Title, UtcDatetime

Name = Annotated[str, StringConstraints(strip_whitespace=True, min_length=2, max_length=200)]
Password = Annotated[str, StringConstraints(min_length=8, max_length=128)]
Email = Annotated[EmailStr, StringConstraints(to_lower=True, max_length=254)]


# --- Пользователи ---
class RegisterIn(BaseModel):
    email: Email
    password: Password
    full_name: Name
    # Администратора через открытую регистрацию создать нельзя
    role: Literal["teacher", "student"]
    preferred_language: Language = "ru"


class LoginIn(BaseModel):
    email: Email
    password: Annotated[str, StringConstraints(max_length=128)]


class ProfileIn(BaseModel):
    full_name: Name
    preferred_language: Language


class PasswordIn(BaseModel):
    current_password: Annotated[str, StringConstraints(max_length=128)]
    new_password: Password


class UserOut(Out):
    id: str
    email: str
    full_name: str
    role: Role
    preferred_language: Language


# --- Администрирование ---
class AdminUserIn(BaseModel):
    email: Email
    password: Password
    full_name: Name
    role: Role
    preferred_language: Language = "ru"


class AdminUserPatch(BaseModel):
    full_name: Name | None = None
    role: Role | None = None
    is_active: bool | None = None


class AdminPasswordIn(BaseModel):
    new_password: Password


class AdminUserOut(UserOut):
    is_active: bool
    created_at: UtcDatetime


class AdminUserPage(BaseModel):
    items: list[AdminUserOut]
    total: int
    page_count: int


class AdminUserDetailOut(AdminUserOut):
    course_count: int
    work_count: int
    attempt_count: int
    # Аккаунт с данными нельзя удалить или перевести на другую роль
    has_data: bool


class AdminCourseOut(BaseModel):
    id: str
    title: str
    language: Language
    created_at: UtcDatetime
    teacher_id: str
    teacher_name: str
    student_count: int
    material_count: int
    test_count: int
    assignment_count: int


# --- Курсы ---
class CourseIn(BaseModel):
    title: Title
    description: OptionalText = ""
    language: Language


class CourseOut(Out):
    id: str
    title: str
    description: str | None
    language: Language
    created_at: UtcDatetime
    teacher_name: str
    student_count: int


class AddStudentIn(BaseModel):
    email: Email


class CourseStudentOut(BaseModel):
    id: str
    full_name: str
    email: str
    joined_at: UtcDatetime


# --- Материалы ---
class DocumentOut(BaseModel):
    id: str
    course_id: str
    course_title: str
    title: str
    file_type: FileType
    original_language: Language
    is_published: bool
    created_at: UtcDatetime


class DocumentIn(BaseModel):
    title: Title
    is_published: bool


class GenerateIn(BaseModel):
    kind: Kind
    language: Language


class JobOut(Out):
    id: str
    kind: Kind
    language: Language
    processing_status: Status
    processing_error: str | None
    created_at: UtcDatetime


class SummaryOut(Out):
    id: str
    content: str
    language: Language
    created_at: UtcDatetime


class SummaryIn(BaseModel):
    content: LongText


class Criterion(BaseModel):
    name: Title
    weight: Annotated[int, Field(ge=1, le=100)]
    description: OptionalText = ""


class CaseIn(BaseModel):
    title: Title
    description: LongText
    expected_solution: LongText
    evaluation_criteria: Annotated[list[Criterion], Field(min_length=1, max_length=10)]

    @model_validator(mode="after")
    def weights_sum_to_100(self) -> Self:
        if sum(item.weight for item in self.evaluation_criteria) != 100:
            raise ValueError("weights must sum to 100")
        return self


class CaseOut(BaseModel):
    id: str
    document_id: str
    document_title: str
    title: str
    description: str
    # Студент решение не получает
    expected_solution: str | None
    evaluation_criteria: list[Criterion]
    created_at: UtcDatetime


class TestOut(BaseModel):
    id: str
    title: str
    description: str | None
    status: TestStatus
    course_id: str
    course_title: str
    document_id: str | None
    question_count: int
    attempt_count: int
    created_at: UtcDatetime
    my_score: float | None = None
    my_status: Status | None = None


class DocumentDetail(BaseModel):
    document: DocumentOut
    text_preview: str | None
    summaries: list[SummaryOut]
    cases: list[CaseOut]
    tests: list[TestOut]
    jobs: list[JobOut]
    ai_configured: bool


# --- Тесты ---
class TestIn(BaseModel):
    title: Title
    description: OptionalText = ""
    status: TestStatus


class QuestionIn(BaseModel):
    question_text: LongText
    options: Annotated[list[Title], Field(max_length=8)] = []
    correct_indexes: Annotated[list[int], Field(max_length=8)] = []
    reference_answer: OptionalText = ""
    explanation: OptionalText = ""


class QuestionOut(BaseModel):
    id: str
    position: int
    question_text: str
    question_type: QuestionType
    difficulty: Difficulty
    options: list[str]
    # Эти поля есть только в ответе преподавателю
    correct_indexes: list[int] | None = None
    reference_answer: str | None = None
    explanation: str | None = None


class AttemptIn(BaseModel):
    # id вопроса -> номера вариантов или текст
    answers: Annotated[
        dict[
            str,
            Annotated[list[int], Field(max_length=8)]
            | Annotated[str, StringConstraints(strip_whitespace=True, max_length=4000)],
        ],
        Field(max_length=100),
    ]


class AttemptOut(BaseModel):
    id: str
    student_name: str
    processing_status: Status
    processing_error: str | None
    score: float | None
    answers: dict[str, Any]
    results: dict[str, Any] | None
    created_at: UtcDatetime


class TestDetail(BaseModel):
    test: TestOut
    questions: list[QuestionOut]
    attempts: list[AttemptOut]


# --- Задания и работы ---
class AssignmentIn(BaseModel):
    course_id: str
    title: Title
    description: OptionalText = ""
    assignment_type: AssignmentType
    deadline: UtcDatetime | None = None
    status: AssignmentStatus


class AssignmentOut(BaseModel):
    id: str
    course_id: str
    course_title: str
    title: str
    description: str | None
    assignment_type: AssignmentType
    deadline: UtcDatetime | None
    status: AssignmentStatus
    created_at: UtcDatetime
    submission_count: int
    my_submission_id: str | None = None


class SubmissionOut(BaseModel):
    id: str
    assignment_id: str
    assignment_title: str
    course_id: str
    course_title: str
    student_name: str
    file_type: FileType
    state: str
    error: str | None
    total_score: float | None
    understanding_level: Level | None
    review_status: ReviewStatus | None
    created_at: UtcDatetime


class VerificationItemOut(BaseModel):
    id: str
    position: int
    question_text: str
    difficulty: Difficulty
    answer_text: str | None
    score: float | None
    feedback: str | None
    # Только преподавателю
    expected_answer: str | None = None
    evaluation_criteria: list[str] | None = None


class ResultOut(Out):
    ai_feedback: str
    strengths: list[str] | None
    weaknesses: list[str] | None
    recommendations: list[str] | None
    teacher_comment: str | None


class SubmissionDetail(BaseModel):
    submission: SubmissionOut
    analysis: dict[str, Any] | None
    items: list[VerificationItemOut]
    result: ResultOut | None


class AnswerIn(BaseModel):
    question_id: str
    answer_text: Annotated[
        str, StringConstraints(strip_whitespace=True, min_length=1, max_length=4000)
    ]


class AnswersIn(BaseModel):
    answers: Annotated[list[AnswerIn], Field(min_length=5, max_length=5)]


class ReviewIn(BaseModel):
    status: ReviewStatus
    comment: OptionalText = ""
    total_score: Annotated[float, Field(ge=0, le=100)]


# --- Сводка ---
class DashboardOut(BaseModel):
    counts: dict[str, int]


class CourseStat(BaseModel):
    course_id: str
    course_title: str
    checked_works: int
    average_score: float | None
    test_attempts: int
    average_test_score: float | None


class AnalyticsOut(BaseModel):
    levels: dict[str, int]
    courses: list[CourseStat]
