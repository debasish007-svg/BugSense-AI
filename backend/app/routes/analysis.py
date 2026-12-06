
from datetime import datetime, timezone
from pathlib import Path

from fastapi import APIRouter, HTTPException

from app.projects.service import get_project_files
from app.analysis.service import analyze_python_code
from app.analysis.storage import save_analysis_run

router = APIRouter(prefix="/api/analysis", tags=["Code Analysis"])

STORAGE_DIR = Path(__file__).resolve().parents[1] / "storage"


@router.post("/projects/{project_id}/run")
def run_project_analysis(project_id: str):
    started_at = datetime.now(timezone.utc).isoformat()

    try:
        project_files = get_project_files(project_id)
    except ValueError as error:
        raise HTTPException(status_code=404, detail=str(error))

    findings = []
    files_analyzed = 0
    files_skipped = 0

    for file_info in project_files:
        filename = file_info["original_filename"]

        # MVP: Python files only
        if Path(filename).suffix.lower() != ".py":
            files_skipped += 1
            continue

        stored_filename = file_info["stored_filename"]
        file_path = (STORAGE_DIR / stored_filename).resolve()

        # Ensure the file remains inside the storage directory
        if not file_path.is_relative_to(STORAGE_DIR.resolve()):
            files_skipped += 1
            continue

        if not file_path.is_file():
            files_skipped += 1
            continue

        try:
            code = file_path.read_text(encoding="utf-8")
            result = analyze_python_code(code)
        except (UnicodeDecodeError, OSError):
            files_skipped += 1
            continue

        files_analyzed += 1

        for finding in result["findings"]:
            findings.append({
                **finding,
                "filename": filename,
            })

    summary = {
        "total": len(findings),
        "critical": sum(f["severity"] == "critical" for f in findings),
        "high": sum(f["severity"] == "high" for f in findings),
        "medium": sum(f["severity"] == "medium" for f in findings),
        "low": sum(f["severity"] == "low" for f in findings),
    }

    finished_at = datetime.now(timezone.utc).isoformat()

    try:
        analysis_id = save_analysis_run(
            project_id=project_id,
            files_analyzed=files_analyzed,
            files_skipped=files_skipped,
            findings=findings,
            summary=summary,
            started_at=started_at,
            finished_at=finished_at,
        )
    except (KeyError, ValueError, OSError) as error:
        raise HTTPException(
            status_code=500,
            detail=f"Unable to save analysis results: {error}",
        )

    return {
        "analysis_id": analysis_id,
        "project_id": project_id,
        "files_analyzed": files_analyzed,
        "files_skipped": files_skipped,
        "findings": findings,
        "summary": summary,
        "analysis_type": "static",
    }
