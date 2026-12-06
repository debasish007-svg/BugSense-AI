from pathlib import Path
from fastapi import UploadFile

# Allowed source-code file extensions
ALLOWED_EXTENSIONS = {
    ".py",
    ".js",
    ".jsx",
    ".ts",
    ".tsx",
    ".java",
    ".c",
    ".cpp",
    ".h",
    ".cs",
    ".go",
    ".rs",
}

MAX_FILE_SIZE = 2 * 1024 * 1024  # 2 MB


async def validate_uploaded_file(file: UploadFile) -> tuple[bool, str]:
    """Validate an uploaded source-code file."""

    filename = file.filename or ""
    extension = Path(filename).suffix.lower()

    if not filename:
        return False, "Filename is missing."

    if extension not in ALLOWED_EXTENSIONS:
        return False, "Unsupported file type."

    content = await file.read(MAX_FILE_SIZE + 1)

    if not content:
        return False, "The uploaded file is empty."

    if len(content) > MAX_FILE_SIZE:
        return False, "File exceeds the 2 MB size limit."

    try:
        content.decode("utf-8")
    except UnicodeDecodeError:
        return False, "File must contain valid UTF-8 text."

    await file.seek(0)

    return True, "File validated successfully."