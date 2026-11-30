import os
from pathlib import Path, PurePosixPath
from uuid import uuid4

from fastapi import HTTPException, UploadFile, status

from app.core.config import settings


ALLOWED_EXTENSIONS = {
    ".pdf": "pdf",
    ".doc": "docx",
    ".docx": "docx",
    ".ppt": "pptx",
    ".pptx": "pptx",
    ".txt": "txt",
    ".md": "md",
}
CHUNK_SIZE = 1024 * 1024


def safe_original_name(filename: str | None) -> str:
    name = (filename or "").replace("\\", "/").rsplit("/", maxsplit=1)[-1].strip()
    if not name or len(name) > 255:
        raise HTTPException(
            status_code=status.HTTP_400_BAD_REQUEST,
            detail="Tên file không hợp lệ",
        )
    return name


def get_file_type(filename: str) -> str:
    extension = Path(filename).suffix.lower()
    file_type = ALLOWED_EXTENSIONS.get(extension)
    if file_type is None:
        raise HTTPException(
            status_code=status.HTTP_415_UNSUPPORTED_MEDIA_TYPE,
            detail="Chỉ hỗ trợ PDF, Word, PowerPoint, TXT và Markdown",
        )
    return file_type


def resolve_storage_path(storage_key: str) -> Path:
    root = settings.upload_dir.resolve()
    parts = PurePosixPath(storage_key).parts
    path = (root / Path(*parts)).resolve()
    if not path.is_relative_to(root) or path == root:
        raise ValueError("Storage key nằm ngoài thư mục upload")
    return path


async def save_upload(
    file: UploadFile,
    *,
    user_id: str,
    original_name: str,
) -> tuple[str, str, int]:
    file_type = get_file_type(original_name)
    suffix = Path(original_name).suffix.lower()
    storage_key = f"{user_id}/{uuid4().hex}{suffix}"
    target_path = resolve_storage_path(storage_key)
    target_path.parent.mkdir(parents=True, exist_ok=True)
    temporary_path = target_path.with_name(f".{target_path.name}.{uuid4().hex}.part")
    file_size = 0
    completed = False

    try:
        with temporary_path.open("xb") as destination:
            while chunk := await file.read(CHUNK_SIZE):
                file_size += len(chunk)
                if file_size > settings.max_upload_bytes:
                    raise HTTPException(
                        status_code=status.HTTP_413_CONTENT_TOO_LARGE,
                        detail="Dung lượng file vượt quá giới hạn cho phép",
                    )
                destination.write(chunk)
        if file_size == 0:
            raise HTTPException(
                status_code=status.HTTP_400_BAD_REQUEST,
                detail="File tải lên đang trống",
            )
        os.replace(temporary_path, target_path)
        completed = True
    finally:
        if not completed:
            temporary_path.unlink(missing_ok=True)

    return storage_key, file_type, file_size


def delete_stored_file(storage_key: str) -> None:
    path = resolve_storage_path(storage_key)
    try:
        path.unlink()
    except FileNotFoundError:
        return
