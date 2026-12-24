"""Экспорт теста в Moodle XML, Word и Excel."""

import html
import io
import re
import xml.etree.ElementTree as ET
from collections.abc import Callable
from urllib.parse import quote

from docx import Document as DocxDocument
from openpyxl import Workbook
from openpyxl.styles import Alignment, Font

from app.models import Language, Question, Test

TEXT: dict[Language, dict[str, str]] = {
    "ru": {
        "easy": "Лёгкий", "medium": "Средний", "hard": "Сложный",
        "single_choice": "Один ответ", "multiple_choice": "Несколько ответов",
        "open_answer": "Открытый вопрос", "answer": "Правильный ответ",
        "explanation": "Пояснение", "answers": "Ответы для преподавателя", "test": "Тест",
        "question": "Вопрос", "type": "Тип", "difficulty": "Сложность", "option": "Вариант",
    },
    "tg": {
        "easy": "Осон", "medium": "Миёна", "hard": "Душвор",
        "single_choice": "Як ҷавоб", "multiple_choice": "Якчанд ҷавоб",
        "open_answer": "Саволи кушода", "answer": "Ҷавоби дуруст",
        "explanation": "Шарҳ", "answers": "Ҷавобҳо барои омӯзгор", "test": "Тест",
        "question": "Савол", "type": "Намуд", "difficulty": "Душворӣ", "option": "Вариант",
    },
}  # fmt: skip

# Символы, которые запрещены в XML, а значит, и в DOCX и XLSX
_ILLEGAL = re.compile("[\x00-\x08\x0b\x0c\x0e-\x1f\ufffe\uffff]")


def _clean(value: str | None) -> str:
    return _ILLEGAL.sub("", value or "")


def _letter(index: int) -> str:
    return "ABCDEFGH"[index]


def _answer(question: Question) -> str:
    if isinstance(question.correct_answer, str):
        return _clean(question.correct_answer)
    return ", ".join(_letter(index) for index in question.correct_answer)


def _text_node(parent: ET.Element, tag: str, text: str, **attributes: str) -> ET.Element:
    node = ET.SubElement(parent, tag, attributes)
    # Moodle показывает поле как HTML, поэтому текст экранируется
    is_html = attributes.get("format") == "html"
    ET.SubElement(node, "text").text = html.escape(_clean(text)) if is_html else _clean(text)
    return node


def _fraction(value: float) -> str:
    return f"{value:.5f}".rstrip("0").rstrip(".")


def to_moodle(test: Test, questions: list[Question], language: Language) -> bytes:
    root = ET.Element("quiz")
    category = ET.SubElement(root, "question", type="category")
    # Косая черта в Moodle разделяет категории
    title = test.title.replace("/", "//")
    _text_node(category, "category", f"$course$/top/{title}")
    for question in questions:
        is_open = isinstance(question.correct_answer, str)
        node = ET.SubElement(root, "question", type="essay" if is_open else "multichoice")
        _text_node(node, "name", f"{question.position}. {question.question_text[:80]}")
        _text_node(node, "questiontext", question.question_text, format="html")
        _text_node(node, "generalfeedback", question.explanation or "", format="html")
        ET.SubElement(node, "defaultgrade").text = "1"
        ET.SubElement(node, "penalty").text = "0"
        ET.SubElement(node, "hidden").text = "0"
        if isinstance(question.correct_answer, str):
            ET.SubElement(node, "responseformat").text = "editor"
            ET.SubElement(node, "responserequired").text = "1"
            _text_node(node, "graderinfo", question.correct_answer, format="html")
            continue
        options, correct = question.options or [], question.correct_answer
        ET.SubElement(node, "single").text = "true" if len(correct) == 1 else "false"
        ET.SubElement(node, "shuffleanswers").text = "true"
        ET.SubElement(node, "answernumbering").text = "ABCD"
        # В вопросе с несколькими ответами ошибка отнимает баллы, иначе выгодно отметить всё
        penalty = 0 if len(correct) == 1 else -100 / max(1, len(options) - len(correct))
        for index, option in enumerate(options):
            value = 100 / len(correct) if index in correct else penalty
            answer = _text_node(node, "answer", option, fraction=_fraction(value), format="html")
            _text_node(answer, "feedback", "", format="html")
    ET.indent(root)
    return ET.tostring(root, encoding="utf-8", xml_declaration=True)


def to_docx(test: Test, questions: list[Question], language: Language) -> bytes:
    label = TEXT[language]
    document = DocxDocument()
    document.add_heading(_clean(test.title), 0)
    if test.description:
        document.add_paragraph(_clean(test.description))
    for question in questions:
        paragraph = document.add_paragraph()
        paragraph.paragraph_format.keep_with_next = True
        paragraph.add_run(f"{question.position}. {_clean(question.question_text)}").bold = True
        for index, option in enumerate(question.options or []):
            document.add_paragraph(f"{_letter(index)}) {_clean(option)}")
        if not question.options:
            document.add_paragraph("_" * 60)
    document.add_page_break()
    document.add_heading(label["answers"], 1)
    for question in questions:
        paragraph = document.add_paragraph()
        paragraph.add_run(f"{question.position}. {_answer(question)}").bold = True
        paragraph.add_run(f" ({label[question.difficulty].lower()})")
        if question.explanation:
            document.add_paragraph(f"{label['explanation']}: {_clean(question.explanation)}")
    buffer = io.BytesIO()
    document.save(buffer)
    return buffer.getvalue()


def to_xlsx(test: Test, questions: list[Question], language: Language) -> bytes:
    label = TEXT[language]
    book = Workbook()
    sheet = book.active
    sheet.title = label["test"]
    option_count = max((len(question.options or []) for question in questions), default=0)
    rows = [
        ["№", label["question"], label["type"], label["difficulty"]]
        + [f"{label['option']} {_letter(index)}" for index in range(option_count)]
        + [label["answer"], label["explanation"]]
    ]
    for question in questions:
        options = [_clean(option) for option in question.options or []]
        rows.append(
            [
                question.position,
                _clean(question.question_text),
                label[question.question_type],
                label[question.difficulty],
                *options,
                *[""] * (option_count - len(options)),
                _answer(question),
                _clean(question.explanation),
            ]
        )
    for row_number, row in enumerate(rows, 1):
        for column, value in enumerate(row, 1):
            cell = sheet.cell(row_number, column, value)
            if isinstance(value, str):
                # Текст, который начинается с "=", не должен стать формулой
                cell.data_type = "s"
            cell.alignment = Alignment(wrap_text=True, vertical="top")
            if row_number == 1:
                cell.font = Font(bold=True)
    widths = [5, 60, 20, 14, *[28] * option_count, 30, 60]
    for column, width in enumerate(widths, 1):
        sheet.column_dimensions[sheet.cell(1, column).column_letter].width = width
    sheet.freeze_panes = "A2"
    buffer = io.BytesIO()
    book.save(buffer)
    return buffer.getvalue()


def content_disposition(name: str) -> str:
    return f"attachment; filename*=UTF-8''{quote(name, safe='')}"


Exporter = Callable[[Test, list[Question], Language], bytes]
EXPORTERS: dict[str, tuple[Exporter, str]] = {
    "xml": (to_moodle, "application/xml"),
    "docx": (
        to_docx,
        "application/vnd.openxmlformats-officedocument.wordprocessingml.document",
    ),
    "xlsx": (to_xlsx, "application/vnd.openxmlformats-officedocument.spreadsheetml.sheet"),
}
