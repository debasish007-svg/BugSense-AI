
import ast
import hashlib
import shutil
import sqlite3
from datetime import datetime, timezone

from app.projects.service import DATABASE_PATH
from app.analysis.fix_service import (
    get_fix_preview,
    STORAGE_DIR,
    MAX_SOURCE_SIZE,
)

BACKUP_DIR = STORAGE_DIR / "backups"


def apply_suggested_fix(finding_id: str) -> dict:
    """Apply a supported fix after explicit user confirmation."""

    preview = get_fix_preview(finding_id)
    suggestion_type = preview["suggestion_type"]
    suggested_code = preview["suggested_code"]

    if suggestion_type not in ("line_replacement", "block_replacement"):
        raise ValueError(
            "Automatic apply is not supported for this suggestion. "
            "Please review and edit the code manually."
        )

    if not suggested_code:
        raise ValueError("No applicable suggested fix is available.")

    with sqlite3.connect(DATABASE_PATH) as connection:
        connection.row_factory = sqlite3.Row

        finding = connection.execute("""
            SELECT
                f.project_id,
                f.filename,
                f.line,
                pf.stored_filename
            FROM analysis_findings AS f
            JOIN project_files AS pf
              ON pf.project_id = f.project_id
             AND pf.original_filename = f.filename
            WHERE f.finding_id = ?
            ORDER BY pf.created_at DESC
            LIMIT 1
        """, (finding_id,)).fetchone()

    if finding is None:
        raise ValueError("Source file not found.")

    file_path = (STORAGE_DIR / finding["stored_filename"]).resolve()

    if not file_path.is_relative_to(STORAGE_DIR.resolve()):
        raise ValueError("Invalid source file path.")

    if not file_path.is_file():
        raise ValueError("Source file is unavailable.")

    if file_path.stat().st_size > MAX_SOURCE_SIZE:
        raise ValueError("Source file exceeds the size limit.")

    try:
        source = file_path.read_text(encoding="utf-8")
    except (UnicodeDecodeError, OSError):
        raise ValueError("Unable to read source file.")

    source_hash = hashlib.sha256(source.encode("utf-8")).hexdigest()

    if source_hash != preview.get("source_sha256"):
        raise ValueError(
            "Source has changed since preview. Refresh the preview "
            "or run analysis again."
        )

    if suggestion_type == "line_replacement":
        lines = source.splitlines(keepends=True)
        line_number = finding["line"]

        if line_number < 1 or line_number > len(lines):
            raise ValueError("Invalid finding line number.")

        expected = preview["original_snippet"].splitlines()

        if not expected:
            raise ValueError("Unable to verify original source.")

        original_line = expected[min(4, line_number - 1)]
        old_line = lines[line_number - 1]

        if old_line.rstrip("\r\n") != original_line:
            raise ValueError(
                "Source line does not match the preview. "
                "Run analysis again."
            )

        newline = (
            "\r\n" if old_line.endswith("\r\n")
            else "\n" if old_line.endswith("\n")
            else ""
        )

        lines[line_number - 1] = suggested_code + newline
        updated_source = "".join(lines)

    else:
        updated_source = suggested_code

    if len(updated_source.encode("utf-8")) > MAX_SOURCE_SIZE:
        raise ValueError("Updated source exceeds the size limit.")

    try:
        ast.parse(updated_source)
    except SyntaxError:
        raise ValueError(
            "The suggested replacement has invalid Python syntax. "
            "No changes were made."
        )

    BACKUP_DIR.mkdir(parents=True, exist_ok=True)

    backup_name = (
        f"{finding['stored_filename']}."
        f"{datetime.now(timezone.utc).strftime('%Y%m%d%H%M%S%f')}.bak"
    )
    backup_path = BACKUP_DIR / backup_name

    try:
        shutil.copy2(file_path, backup_path)
    except OSError:
        raise ValueError("Could not create a backup. No changes were made.")

    try:
        file_path.write_text(updated_source, encoding="utf-8")
    except OSError:
        try:
            shutil.copy2(backup_path, file_path)
        except OSError:
            raise ValueError(
                "Applying the fix failed and restoration also failed. "
                f"Backup available at: {backup_path}"
            )

        raise ValueError(
            "Could not apply the fix. Original uploaded file was restored."
        )

    return {
        "success": True,
        "message": "Suggested fix applied successfully.",
        "filename": finding["filename"],
        "backup_created": True,
    }
