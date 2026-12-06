
import uuid
from pathlib import Path

from fastapi import UploadFile

STORAGE_DIR = Path(__file__).resolve().parent.parent / "storage"
MAX_FILE_SIZE = 2 * 1024 * 1024


async def save_uploaded_file(file: UploadFile) -> dict:
    STORAGE_DIR.mkdir(parents=True, exist_ok=True)

    original_name = Path(file.filename or "").name
    extension = Path(original_name).suffix.lower()

    unique_name = f"{uuid.uuid4().hex}{extension}"
    destination = STORAGE_DIR / unique_name

    content = await file.read(MAX_FILE_SIZE + 1)

    if not content:
        raise ValueError("Uploaded file is empty.")

    if len(content) > MAX_FILE_SIZE:
        raise ValueError("File exceeds the 2 MB size limit.")

    try:
        content.decode("utf-8")
    except UnicodeDecodeError:
        raise ValueError("File must contain valid UTF-8 text.")

    with destination.open("xb") as uploaded_file:
        uploaded_file.write(content)

    return {
        "original_filename": original_name,
        "stored_filename": unique_name,
        "size_bytes": len(content),
    }
