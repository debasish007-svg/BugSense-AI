
from fastapi import APIRouter, UploadFile, File, HTTPException

from app.uploads.service import validate_uploaded_file
from app.uploads.storage import save_uploaded_file
from app.projects.service import add_project_file

router = APIRouter(prefix="/api/upload", tags=["File Upload"])


@router.post("/validate")
async def validate_file(file: UploadFile = File(...)):
    is_valid, message = await validate_uploaded_file(file)

    if not is_valid:
        raise HTTPException(status_code=400, detail=message)

    try:
        saved_file = await save_uploaded_file(file)
    except ValueError as error:
        raise HTTPException(status_code=400, detail=str(error))

    return {
        "success": True,
        "message": "File validated and saved successfully.",
        **saved_file,
    }


@router.post("/projects/{project_id}/upload")
async def upload_file_to_project(
    project_id: str,
    file: UploadFile = File(...),
):
    is_valid, message = await validate_uploaded_file(file)

    if not is_valid:
        raise HTTPException(status_code=400, detail=message)

    try:
        saved_file = await save_uploaded_file(file)
        file_record = add_project_file(project_id, saved_file)

    except ValueError as error:
        raise HTTPException(status_code=400, detail=str(error))

    return {
        "success": True,
        "message": "File uploaded to project successfully.",
        **file_record,
    }
