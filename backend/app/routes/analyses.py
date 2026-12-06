
from fastapi import APIRouter

from app.analysis.storage import list_analysis_runs

router = APIRouter(prefix="/api/analyses", tags=["Analysis History"])


@router.get("/")
def get_analysis_history():
    """Return all saved analysis runs."""
    return list_analysis_runs()
