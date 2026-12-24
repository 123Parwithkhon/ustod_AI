"""Фоновые AI-задачи. Каждая сама открывает сессию и сохраняет статус."""

import logging
from collections.abc import Awaitable, Callable

from sqlalchemy import delete, select, update
from sqlalchemy.ext.asyncio import AsyncSession

from app.ai import tasks
from app.ai.provider import AIError
from app.core.database import new_session
from app.models import (
    Document,
    GenerationJob,
    Language,
    Level,
    PracticalCase,
    Question,
    StudentAnswer,
    Submission,
    Summary,
    Test,
    TestAttempt,
    VerificationQuestion,
    VerificationResult,
)

logger = logging.getLogger(__name__)

Processed = type[GenerationJob] | type[Submission] | type[TestAttempt]

LABELS: dict[Language, dict[str, str]] = {
    "ru": {
        "idea": "Основная идея",
        "brief": "Краткое содержание",
        "terms": "Определения",
        "theses": "Ключевые тезисы",
        "conclusions": "Выводы",
        "situation": "Ситуация",
        "problem": "Проблема",
        "task": "Задача студента",
    },
    "tg": {
        "idea": "Ғояи асосӣ",
        "brief": "Мазмуни мухтасар",
        "terms": "Таърифҳо",
        "theses": "Нуктаҳои калидӣ",
        "conclusions": "Хулосаҳо",
        "situation": "Вазъият",
        "problem": "Мушкилот",
        "task": "Супориши донишҷӯ",
    },
}


def level_for(score: float) -> Level:
    if score < 50:
        return "low"
    return "medium" if score < 75 else "high"


async def _run(
    model: Processed, item_id: str, work: Callable[[AsyncSession], Awaitable[None]]
) -> None:
    async def set_status(status: str, error: str | None = None) -> None:
        async with new_session() as session:
            await session.execute(
                update(model)
                .where(model.id == item_id)
                .values(processing_status=status, processing_error=error)
            )
            await session.commit()

    try:
        await set_status("processing")
        async with new_session() as session:
            await work(session)
            await session.commit()
        await set_status("completed")
    except AIError as error:
        await set_status("failed", error.code)
    except Exception:
        logger.exception("Background job failed: %s %s", model.__tablename__, item_id)
        await set_status("failed", "internal_error")


async def _text(
    session: AsyncSession, model: type[Document] | type[Submission], item_id: str
) -> str:
    return await session.scalar(select(model.extracted_text).where(model.id == item_id)) or ""


def _summary_text(result: tasks.SummaryOut, language: Language) -> str:
    label = LABELS[language]
    parts = [
        f"# {result.title}",
        f"## {label['idea']}\n{result.main_idea}",
        f"## {label['brief']}\n{result.brief}",
    ]
    if result.definitions:
        terms = "\n".join(f"- {item.term}: {item.meaning}" for item in result.definitions)
        parts.append(f"## {label['terms']}\n{terms}")
    parts.append(f"## {label['theses']}\n" + "\n".join(f"- {item}" for item in result.theses))
    if result.conclusions:
        lines = "\n".join(f"- {item}" for item in result.conclusions)
        parts.append(f"## {label['conclusions']}\n{lines}")
    return "\n\n".join(parts)


async def _add_test(session: AsyncSession, document: Document, result: tasks.TestOut) -> None:
    test = Test(
        teacher_id=document.teacher_id,
        course_id=document.course_id,
        document_id=document.id,
        title=result.title[:255],
    )
    session.add(test)
    await session.flush()
    position = 0
    for difficulty, group in (
        ("easy", result.easy),
        ("medium", result.medium),
        ("hard", result.hard),
    ):
        for item in group:
            position += 1
            is_open = item.question_type == "open_answer"
            session.add(
                Question(
                    test_id=test.id,
                    position=position,
                    question_text=item.question_text,
                    question_type=item.question_type,
                    difficulty=difficulty,
                    options=None if is_open else item.options,
                    correct_answer=item.reference_answer
                    if is_open
                    else sorted(item.correct_indexes),
                    explanation=item.explanation,
                )
            )


async def run_generation(job_id: str) -> None:
    async def work(session: AsyncSession) -> None:
        job = await session.get_one(GenerationJob, job_id)
        document = await session.get_one(Document, job.document_id)
        text = await _text(session, Document, document.id)
        # Соединение с базой не держим, пока отвечает AI
        await session.commit()
        if job.kind == "summary":
            summary = await tasks.make_summary(text, job.language)
            session.add(
                Summary(
                    document_id=document.id,
                    content=_summary_text(summary, job.language),
                    language=job.language,
                )
            )
        elif job.kind == "test":
            await _add_test(session, document, await tasks.make_test(text, job.language))
        else:
            case = await tasks.make_case(text, job.language)
            label = LABELS[job.language]
            session.add(
                PracticalCase(
                    document_id=document.id,
                    teacher_id=document.teacher_id,
                    title=case.title[:255],
                    description=f"## {label['situation']}\n{case.situation}\n\n"
                    f"## {label['problem']}\n{case.problem}\n\n## {label['task']}\n{case.task}",
                    expected_solution=case.expected_solution,
                    evaluation_criteria=[item.model_dump() for item in case.criteria],
                )
            )

    await _run(GenerationJob, job_id, work)


async def run_analysis(submission_id: str) -> None:
    async def work(session: AsyncSession) -> None:
        submission = await session.get_one(Submission, submission_id)
        text = await _text(session, Submission, submission_id)
        await session.commit()
        result = await tasks.analyse_submission(text)
        submission.analysis = result.model_dump(exclude={"questions"})
        await session.execute(
            delete(VerificationQuestion).where(VerificationQuestion.submission_id == submission_id)
        )
        for position, item in enumerate(result.questions, 1):
            session.add(
                VerificationQuestion(
                    submission_id=submission_id,
                    position=position,
                    question_text=item.question_text,
                    expected_answer=item.expected_answer,
                    evaluation_criteria=item.criteria,
                    difficulty=item.difficulty,
                )
            )

    await _run(Submission, submission_id, work)


async def run_assessment(submission_id: str) -> None:
    async def work(session: AsyncSession) -> None:
        submission = await session.get_one(Submission, submission_id)
        text = await _text(session, Submission, submission_id)
        rows = (
            await session.execute(
                select(VerificationQuestion, StudentAnswer)
                .join(StudentAnswer)
                .where(VerificationQuestion.submission_id == submission_id)
                .order_by(VerificationQuestion.position)
            )
        ).all()
        await session.commit()
        result = await tasks.assess_understanding(
            text,
            [
                tasks.GradingItem(
                    question=question.question_text,
                    expected_answer=question.expected_answer,
                    criteria=question.evaluation_criteria or [],
                    student_answer=answer.answer_text,
                )
                for question, answer in rows
            ],
        )
        for grade in result.grades:
            answer = rows[grade.number - 1][1]
            answer.score = grade.score
            answer.feedback = grade.feedback
        # Итог считает код, а не модель
        total = round(sum(grade.score for grade in result.grades) / len(result.grades), 2)
        session.add(
            VerificationResult(
                submission_id=submission_id,
                student_id=submission.student_id,
                total_score=total,
                understanding_level=level_for(total),
                ai_feedback=result.overall_feedback,
                strengths=result.strengths,
                weaknesses=result.weaknesses,
                recommendations=result.recommendations,
            )
        )

    await _run(Submission, submission_id, work)


async def run_test_grading(attempt_id: str) -> None:
    async def work(session: AsyncSession) -> None:
        attempt = await session.get_one(TestAttempt, attempt_id)
        questions = (
            await session.scalars(
                select(Question)
                .where(Question.test_id == attempt.test_id)
                .order_by(Question.position)
            )
        ).all()
        await session.commit()
        results: dict[str, dict[str, object]] = {}
        open_questions: list[Question] = []
        for question in questions:
            given = attempt.answers.get(question.id)
            if question.question_type != "open_answer":
                results[question.id] = {
                    "score": 100 if given == question.correct_answer else 0,
                    "feedback": None,
                }
            elif given:
                open_questions.append(question)
            else:
                results[question.id] = {"score": 0, "feedback": None}
        if open_questions:
            graded = await tasks.grade_open_answers(
                [
                    tasks.GradingItem(
                        question=question.question_text,
                        expected_answer=str(question.correct_answer),
                        criteria=[],
                        student_answer=attempt.answers[question.id],
                    )
                    for question in open_questions
                ]
            )
            for grade in graded.grades:
                results[open_questions[grade.number - 1].id] = {
                    "score": grade.score,
                    "feedback": grade.feedback,
                }
        attempt.results = results
        attempt.score = round(
            sum(int(item["score"]) for item in results.values()) / len(results), 2
        )

    await _run(TestAttempt, attempt_id, work)


async def fail_interrupted() -> None:
    """После перезапуска сервера незавершённые задачи помечаются, их можно повторить."""
    async with new_session() as session:
        for model in (GenerationJob, Submission, TestAttempt):
            await session.execute(
                update(model)
                .where(model.processing_status.in_(["pending", "processing"]))
                .values(processing_status="failed", processing_error="interrupted")
            )
        await session.commit()
