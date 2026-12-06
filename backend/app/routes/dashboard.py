
import sqlite3

from fastapi import APIRouter

from app.projects.service import DATABASE_PATH, initialize_database
from app.analysis.storage import initialize_analysis_tables

router = APIRouter(prefix="/api/dashboard", tags=["Dashboard"])


@router.get("/stats")
def get_dashboard_stats():
    """Return live dashboard statistics from the database."""
    initialize_database()
    initialize_analysis_tables()

    with sqlite3.connect(DATABASE_PATH) as connection:
        row = connection.execute("""
            SELECT
                (SELECT COUNT(*) FROM projects) AS total_projects,

                COALESCE(
                    (SELECT SUM(files_analyzed) FROM analysis_runs),
                    0
                ) AS files_analyzed,

                COALESCE(
                    (SELECT SUM(bugs_found) FROM analysis_runs),
                    0
                ) AS bugs_detected,

                COALESCE(
                    (SELECT SUM(critical_count) FROM analysis_runs),
                    0
                ) AS critical_issues
        """).fetchone()

    return {
        "totalProjects": row[0],
        "filesAnalyzed": row[1],
        "bugsDetected": row[2],
        "criticalIssues": row[3],
    }


@router.get("/activity")
def get_dashboard_activity():
    """Return recent project, bug, and analysis activity."""
    initialize_database()
    initialize_analysis_tables()

    with sqlite3.connect(DATABASE_PATH) as connection:
        connection.row_factory = sqlite3.Row

        rows = connection.execute("""
            SELECT *
            FROM (
                SELECT
                    'analysis-' || a.analysis_id AS id,
                    'analysis' AS type,
                    'Analysis completed for ' || p.name AS message,
                    COALESCE(a.finished_at, a.started_at) AS timestamp
                FROM analysis_runs AS a
                JOIN projects AS p
                    ON p.project_id = a.project_id

                UNION ALL

                SELECT
                    'bug-' || f.finding_id AS id,
                    'bug' AS type,
                    f.title || ' detected in ' || p.name AS message,
                    f.created_at AS timestamp
                FROM analysis_findings AS f
                JOIN projects AS p
                    ON p.project_id = f.project_id

                UNION ALL

                SELECT
                    'file-' || f.file_id AS id,
                    'project' AS type,
                    'File uploaded: ' || f.original_filename
                        || ' (' || p.name || ')' AS message,
                    f.created_at AS timestamp
                FROM project_files AS f
                JOIN projects AS p
                    ON p.project_id = f.project_id
            )
            ORDER BY timestamp DESC
            LIMIT 10
        """).fetchall()

    return [dict(row) for row in rows]
