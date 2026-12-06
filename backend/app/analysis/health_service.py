
import sqlite3

from app.projects.service import DATABASE_PATH, initialize_database
from app.analysis.storage import initialize_analysis_tables


def calculate_project_health(project_id: str) -> dict:
    """
    Calculate a project health score using its latest analysis run.

    This is a rule-based score, not an AI prediction.
    """

    initialize_database()
    initialize_analysis_tables()

    with sqlite3.connect(DATABASE_PATH) as connection:
        connection.row_factory = sqlite3.Row

        project = connection.execute(
            """
            SELECT project_id, name
            FROM projects
            WHERE project_id = ?
            """,
            (project_id,),
        ).fetchone()

        if project is None:
            raise ValueError("Project not found.")

        analysis = connection.execute(
            """
            SELECT
                analysis_id,
                files_analyzed,
                bugs_found,
                critical_count,
                high_count,
                medium_count,
                low_count,
                finished_at
            FROM analysis_runs
            WHERE project_id = ?
            ORDER BY started_at DESC
            LIMIT 1
            """,
            (project_id,),
        ).fetchone()

    if analysis is None:
        return {
            "project_id": project_id,
            "project_name": project["name"],
            "health_score": None,
            "health_status": "not_analyzed",
            "risk_level": "unknown",
            "files_analyzed": 0,
            "bugs_found": 0,
            "critical_count": 0,
            "high_count": 0,
            "medium_count": 0,
            "low_count": 0,
            "message": "Run code analysis to calculate project health.",
        }

    critical = analysis["critical_count"]
    high = analysis["high_count"]
    medium = analysis["medium_count"]
    low = analysis["low_count"]

    # Transparent rule-based penalty system.
    penalty = (
        critical * 25
        + high * 15
        + medium * 8
        + low * 3
    )

    score = max(0, min(100, 100 - penalty))

    if score >= 90:
        status = "excellent"
        risk = "low"
    elif score >= 75:
        status = "good"
        risk = "low"
    elif score >= 50:
        status = "needs_attention"
        risk = "medium"
    elif score >= 25:
        status = "poor"
        risk = "high"
    else:
        status = "critical"
        risk = "critical"

    return {
        "project_id": project_id,
        "project_name": project["name"],
        "health_score": score,
        "health_status": status,
        "risk_level": risk,
        "files_analyzed": analysis["files_analyzed"],
        "bugs_found": analysis["bugs_found"],
        "critical_count": critical,
        "high_count": high,
        "medium_count": medium,
        "low_count": low,
        "analysis_id": analysis["analysis_id"],
        "analyzed_at": analysis["finished_at"],
        "message": "Score calculated from the latest static analysis.",
    }
