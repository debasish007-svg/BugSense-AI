
import ast
import hashlib
import re
import sqlite3
from pathlib import Path

from app.projects.service import DATABASE_PATH

STORAGE_DIR = Path(__file__).resolve().parents[1] / "storage"
MAX_SOURCE_SIZE = 2 * 1024 * 1024
CONTEXT_LINES = 4


def _build_mutable_default_fix(source: str, finding_line: int):
    """Build a conservative fix for a simple mutable function default."""

    try:
        tree = ast.parse(source)
    except SyntaxError:
        return None

    lines = source.splitlines()

    for node in ast.walk(tree):
        if not isinstance(node, (ast.FunctionDef, ast.AsyncFunctionDef)):
            continue

        if not (node.lineno <= finding_line <= node.end_lineno):
            continue

        args = node.args
        positional_args = args.posonlyargs + args.args
        defaults = args.defaults
        first_default_index = len(positional_args) - len(defaults)

        for index, default_node in enumerate(defaults):
            if not isinstance(default_node, (ast.List, ast.Dict, ast.Set)):
                continue

            argument = positional_args[first_default_index + index]

            # Only support a simple one-line function signature.
            if default_node.lineno != node.lineno:
                continue

            if node.lineno < 1 or node.lineno > len(lines):
                continue

            original_line = lines[node.lineno - 1]
            start = default_node.col_offset
            end = default_node.end_col_offset

            updated_line = (
                original_line[:start] + "None" + original_line[end:]
            )

            indentation = re.match(r"^\s*", original_line).group()
            body_indentation = indentation + "    "

            insert_at = node.body[0].lineno

            # Keep a docstring as the first statement.
            first_statement = node.body[0]
            if (
                isinstance(first_statement, ast.Expr)
                and isinstance(first_statement.value, ast.Constant)
                and isinstance(first_statement.value.value, str)
            ):
                insert_at = first_statement.end_lineno + 1

            initialization = [
                f"{body_indentation}if {argument.arg} is None:",
                f"{body_indentation}    {argument.arg} = "
                f"{ast.unparse(default_node)}",
            ]

            updated_lines = (
                lines[:node.lineno - 1]
                + [updated_line]
                + lines[node.lineno:insert_at - 1]
                + initialization
                + lines[insert_at - 1:]
            )

            result = "\n".join(updated_lines)

            if source.endswith(("\n", "\r\n")):
                result += "\n"

            try:
                ast.parse(result)
            except SyntaxError:
                return None

            return result

    return None


def get_fix_preview(finding_id: str) -> dict:
    """Return source context and a safe, read-only fix suggestion."""

    with sqlite3.connect(DATABASE_PATH) as connection:
        connection.row_factory = sqlite3.Row

        finding = connection.execute("""
            SELECT
                f.finding_id,
                f.project_id,
                f.rule_id,
                f.title,
                f.message,
                f.line,
                f.severity,
                f.category,
                f.filename,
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
        raise ValueError("Finding or its uploaded source file was not found.")

    file_path = (STORAGE_DIR / finding["stored_filename"]).resolve()

    if not file_path.is_relative_to(STORAGE_DIR.resolve()):
        raise ValueError("Invalid source file path.")

    if not file_path.is_file():
        raise ValueError("Original source file is unavailable.")

    if file_path.stat().st_size > MAX_SOURCE_SIZE:
        raise ValueError("Source file exceeds the preview size limit.")

    try:
        source = file_path.read_text(encoding="utf-8")
    except (UnicodeDecodeError, OSError):
        raise ValueError("Unable to read the original source file.")

    lines = source.splitlines()
    line_number = finding["line"]

    if line_number < 1 or line_number > len(lines):
        raise ValueError("Finding line number is outside the source file.")

    start = max(0, line_number - 1 - CONTEXT_LINES)
    end = min(len(lines), line_number + CONTEXT_LINES)

    original_snippet = "\n".join(lines[start:end])
    suggested_code = None
    suggestion_type = "manual_review"
    explanation = finding["message"]

    original_line = lines[line_number - 1]

    if finding["rule_id"] == "PY002":
        match = re.match(r"^(\s*)except\s*:\s*(#.*)?$", original_line)

        if match:
            comment = f" {match.group(2)}" if match.group(2) else ""
            suggested_code = (
                f"{match.group(1)}except Exception:{comment}"
            )
            suggestion_type = "line_replacement"
            explanation = (
                "This narrows the bare except clause so it does not catch "
                "BaseException subclasses such as KeyboardInterrupt. "
                "Prefer a more specific exception type whenever possible."
            )

    elif finding["rule_id"] == "PY003":
        explanation = (
            "Avoid evaluating untrusted text as Python code. If you only "
            "need to parse Python literals, consider ast.literal_eval(). "
            "It is not a general replacement for eval() or exec()."
        )

    elif finding["rule_id"] == "PY004":
        explanation = (
            "Use None as the default value and initialize a fresh mutable "
            "object inside the function."
        )

        suggested_code = _build_mutable_default_fix(source, line_number)

        if suggested_code is not None:
            suggestion_type = "block_replacement"
            explanation += (
                " The complete updated source is provided. Review it "
                "before applying."
            )
        else:
            explanation += (
                " This function structure is not supported for automatic "
                "replacement and requires manual review."
            )

    elif finding["rule_id"] == "PY005":
        explanation = (
            "Prefer passing a list of command arguments to subprocess "
            "with shell=False. The correct argument list depends on the "
            "actual command and must be reviewed manually."
        )
        suggested_code = (
            'subprocess.run(["program", "argument"], check=True)'
        )

    elif finding["rule_id"] == "PY001":
        explanation = (
            "Python could not parse this source file. Review the syntax "
            "error and surrounding lines, then correct the syntax manually."
        )

    return {
        "finding_id": finding["finding_id"],
        "rule_id": finding["rule_id"],
        "title": finding["title"],
        "message": finding["message"],
        "filename": finding["filename"],
        "line": line_number,
        "severity": finding["severity"],
        "original_snippet": original_snippet,
        "suggested_code": suggested_code,
        "suggestion_type": suggestion_type,
        "explanation": explanation,
        "source": "static_rule",
        "automatic_apply_enabled": False,
        "source_sha256": hashlib.sha256(
            source.encode("utf-8")
        ).hexdigest(),
    }
