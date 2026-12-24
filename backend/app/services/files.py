"""Приём файлов: размер, настоящий формат, извлечение текста, хранение."""

import asyncio
import io
import zipfile
from pathlib import Path
from uuid import uuid4

import pymupdf
from docx import Document as DocxDocument
from docx.table import Table
from fastapi import UploadFile
from fastapi.responses import FileResponse

from app.core.config import get_settings
from app.core.errors import ApiError, not_found
from app.models import FileType

MIME_TYPES: dict[FileType, str] = {
    "pdf": "application/pdf",
    "docx": "application/vnd.openxmlformats-officedocument.wordprocessingml.document",
}
MIN_TEXT = 200
MAX_TEXT = 300_000
MAX_PAGES = 1000
MAX_UNPACKED = 200 * 1024 * 1024


def _detect_type(data: bytes) -> FileType:
    if data.startswith(b"%PDF-"):
        return "pdf"
    try:
        with zipfile.ZipFile(io.BytesIO(data)) as archive:
            if sum(item.file_size for item in archive.infolist()) > MAX_UNPACKED:
                raise ApiError(413, "file_too_large")
            if "word/document.xml" in archive.namelist():
                return "docx"
    except zipfile.BadZipFile:
        pass
    raise ApiError(415, "file_type")


def _read_pdf(data: bytes) -> str:
    with pymupdf.open(stream=data, filetype="pdf") as pdf:
        if pdf.needs_pass:
            raise ApiError(422, "file_protected")
        if pdf.page_count > MAX_PAGES:
            raise ApiError(422, "text_too_long")
        return "\n".join(page.get_text() for page in pdf)


def _read_docx(data: bytes) -> str:
    parts: list[str] = []
    for block in DocxDocument(io.BytesIO(data)).iter_inner_content():
        if isinstance(block, Table):
            parts += [" | ".join(cell.text for cell in row.cells) for row in block.rows]
        else:
            parts.append(block.text)
    return "\n".join(parts)


def parse_file(data: bytes) -> tuple[FileType, str]:
    file_type = _detect_type(data)
    try:
        text = _read_pdf(data) if file_type == "pdf" else _read_docx(data)
    except ApiError:
        raise
    except Exception as error:
        # Библиотеки бросают разные исключения на повреждённых файлах
        raise ApiError(422, "file_damaged") from error
    text = "\n".join(line.strip() for line in text.replace("\x00", "").splitlines() if line.strip())
    if len(text) < MIN_TEXT:
        raise ApiError(422, "text_too_short")
    if len(text) > MAX_TEXT:
        raise ApiError(422, "text_too_long")
    return file_type, text


async def save_upload(upload: UploadFile, folder: str) -> tuple[str, FileType, str]:
    """Возвращает путь внутри storage, тип файла и извлечённый текст."""
    limit = get_settings().max_upload_mb * 1024 * 1024
    data = await upload.read(limit + 1)
    if len(data) > limit:
        raise ApiError(413, "file_too_large")
    file_type, text = await asyncio.to_thread(parse_file, data)
    # Имя создаёт сервер: имя файла от пользователя в путь не попадает
    relative = f"{folder}/{uuid4()}.{file_type}"
    target = get_settings().storage_dir / relative

    def write() -> None:
        target.parent.mkdir(parents=True, exist_ok=True)
        target.write_bytes(data)

    await asyncio.to_thread(write)
    return relative, file_type, text


def _resolve(relative: str) -> Path:
    root = get_settings().storage_dir.resolve()
    path = (root / relative).resolve()
    if not path.is_relative_to(root):
        raise not_found()
    return path


async def delete_file(relative: str) -> None:
    await asyncio.to_thread(_resolve(relative).unlink, missing_ok=True)


def send_file(relative: str, file_type: FileType, name: str) -> FileResponse:
    path = _resolve(relative)
    if not path.is_file():
        raise not_found()
    return FileResponse(path, media_type=MIME_TYPES[file_type], filename=f"{name}.{file_type}")
