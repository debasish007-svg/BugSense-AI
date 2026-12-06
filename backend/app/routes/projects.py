
from fastapi import APIRouter, HTTPException
from pydantic import BaseModel, Field

from app.projects.service import (
    create_project,
    get_all_projects,
    get_project_files,
)

router = APIRouter(prefix="/api/projects", tags=["Projects"])


class ProjectCreateRequest(BaseModel):
    name: str = Field(min_length=1, max_length=100)


@router.post("/")
def create_new_project(request: ProjectCreateRequest):
    try:
        return create_project(request.name)
    except ValueError as error:
        raise HTTPException(status_code=400, detail=str(error))


@router.get("/")
def list_projects():
    return get_all_projects()


@router.get("/{project_id}/files")
def list_project_files(project_id: str):
    try:
        return get_project_files(project_id)
    except ValueError as error:
        raise HTTPException(status_code=404, detail=str(error))
