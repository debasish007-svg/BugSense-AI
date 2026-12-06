
from fastapi import APIRouter, HTTPException, Query

from app.analysis.storage import list_bug_findings
from app.analysis.fix_service import get_fix_preview
from app.analysis.apply_service import apply_suggested_fix

router = APIRouter(prefix="/api/bugs", tags=["Bugs"])


@router.get("/")
def get_all_bugs(project_id: str | None = Query(default=None)):
    return list_bug_findings(project_id)


@router.get("/{finding_id}/fix-preview")
def get_bug_fix_preview(finding_id: str):
    try:
        return get_fix_preview(finding_id)
    except ValueError as error:
        raise HTTPException(status_code=404, detail=str(error))


@router.post("/{finding_id}/apply-fix")
def apply_bug_fix(finding_id: str):
    try:
        return apply_suggested_fix(finding_id)
    except ValueError as error:
        raise HTTPException(status_code=400, detail=str(error))
