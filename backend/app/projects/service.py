
import sqlite3
import uuid
from pathlib import Path

DATABASE_PATH = (
    Path(__file__).resolve().parent.parent
    / "storage"
    / "bugsense.db"
)


def initialize_database():
    """Create database tables if they do not exist."""
    DATABASE_PATH.parent.mkdir(parents=True, exist_ok=True)

    with sqlite3.connect(DATABASE_PATH) as connection:
        connection.execute("""
            CREATE TABLE IF NOT EXISTS projects (
                project_id TEXT PRIMARY KEY,
                name TEXT NOT NULL,
                status TEXT NOT NULL,
                file_count INTEGER NOT NULL DEFAULT 0
            )
        """)

        connection.execute("""
            CREATE TABLE IF NOT EXISTS project_files (
                file_id TEXT PRIMARY KEY,
                project_id TEXT NOT NULL,
                original_filename TEXT NOT NULL,
                stored_filename TEXT NOT NULL,
                size_bytes INTEGER NOT NULL,
                created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
                FOREIGN KEY (project_id)
                    REFERENCES projects (project_id)
            )
        """)


def create_project(name: str) -> dict:
    clean_name = name.strip()

    if not clean_name:
        raise ValueError("Project name cannot be empty.")

    if len(clean_name) > 100:
        raise ValueError("Project name cannot exceed 100 characters.")

    initialize_database()

    project = {
        "project_id": str(uuid.uuid4()),
        "name": clean_name,
        "status": "created",
        "file_count": 0,
    }

    with sqlite3.connect(DATABASE_PATH) as connection:
        connection.execute(
            """
            INSERT INTO projects
            (project_id, name, status, file_count)
            VALUES (?, ?, ?, ?)
            """,
            (
                project["project_id"],
                project["name"],
                project["status"],
                project["file_count"],
            ),
        )

    return project


def get_all_projects() -> list[dict]:
    initialize_database()

    with sqlite3.connect(DATABASE_PATH) as connection:
        connection.row_factory = sqlite3.Row

        rows = connection.execute(
            "SELECT * FROM projects ORDER BY rowid DESC"
        ).fetchall()

    return [dict(row) for row in rows]


def add_project_file(project_id: str, file_info: dict) -> dict:
    """Save file metadata and update the project file count."""
    initialize_database()

    file_record = {
        "file_id": str(uuid.uuid4()),
        "project_id": project_id,
        "original_filename": file_info["original_filename"],
        "stored_filename": file_info["stored_filename"],
        "size_bytes": file_info["size_bytes"],
    }

    with sqlite3.connect(DATABASE_PATH) as connection:
        project = connection.execute(
            "SELECT project_id FROM projects WHERE project_id = ?",
            (project_id,),
        ).fetchone()

        if project is None:
            raise ValueError("Project not found.")

        connection.execute(
            """
            INSERT INTO project_files
            (file_id, project_id, original_filename,
             stored_filename, size_bytes)
            VALUES (?, ?, ?, ?, ?)
            """,
            (
                file_record["file_id"],
                file_record["project_id"],
                file_record["original_filename"],
                file_record["stored_filename"],
                file_record["size_bytes"],
            ),
        )

        connection.execute(
            """
            UPDATE projects
            SET file_count = file_count + 1
            WHERE project_id = ?
            """,
            (project_id,),
        )

    return file_record


def get_project_files(project_id: str) -> list[dict]:
    """Return all uploaded files belonging to a project."""
    initialize_database()

    with sqlite3.connect(DATABASE_PATH) as connection:
        connection.row_factory = sqlite3.Row

        project = connection.execute(
            "SELECT project_id FROM projects WHERE project_id = ?",
            (project_id,),
        ).fetchone()

        if project is None:
            raise ValueError("Project not found.")

        rows = connection.execute(
            """
            SELECT file_id, project_id, original_filename,
                   stored_filename, size_bytes, created_at
            FROM project_files
            WHERE project_id = ?
            ORDER BY created_at DESC
            """,
            (project_id,),
        ).fetchall()

    return [dict(row) for row in rows]
