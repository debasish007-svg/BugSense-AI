
from fastapi import APIRouter, Query

from app.analysis.storage import (
    get_analysis_insights,
    get_analysis_trends,
)

router = APIRouter(
    prefix="/api/insights",
    tags=["Analysis Insights"],
)


@router.get("/")
def read_analysis_insights(
    project_id: str | None = Query(default=None),
):
    return get_analysis_insights(project_id)


@router.get("/trends")
def read_analysis_trends(
    project_id: str | None = Query(default=None),
):
    return get_analysis_trends(project_id)
