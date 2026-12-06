
from fastapi import APIRouter, HTTPException

from app.analysis.health_service import calculate_project_health

router = APIRouter(
    prefix="/api/health",
    tags=["Project Health"],
)


@router.get("/projects/{project_id}")
def get_project_health(project_id: str):
    try:
        return calculate_project_health(project_id)
    except ValueError as error:
        raise HTTPException(
            status_code=404,
            detail=str(error),
        )
