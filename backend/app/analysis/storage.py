
import sqlite3
import uuid

from app.projects.service import DATABASE_PATH


def initialize_analysis_tables():
    """Create tables for analysis history and bug findings."""
    DATABASE_PATH.parent.mkdir(parents=True, exist_ok=True)

    with sqlite3.connect(DATABASE_PATH) as connection:
        connection.execute("""
            CREATE TABLE IF NOT EXISTS analysis_runs (
                analysis_id TEXT PRIMARY KEY,
                project_id TEXT NOT NULL,
                status TEXT NOT NULL,
                files_analyzed INTEGER NOT NULL DEFAULT 0,
                files_skipped INTEGER NOT NULL DEFAULT 0,
                bugs_found INTEGER NOT NULL DEFAULT 0,
                critical_count INTEGER NOT NULL DEFAULT 0,
                high_count INTEGER NOT NULL DEFAULT 0,
                medium_count INTEGER NOT NULL DEFAULT 0,
                low_count INTEGER NOT NULL DEFAULT 0,
                started_at TEXT NOT NULL,
                finished_at TEXT,
                FOREIGN KEY (project_id)
                    REFERENCES projects (project_id)
            )
        """)

        connection.execute("""
            CREATE TABLE IF NOT EXISTS analysis_findings (
                finding_id TEXT PRIMARY KEY,
                analysis_id TEXT NOT NULL,
                project_id TEXT NOT NULL,
                rule_id TEXT NOT NULL,
                title TEXT NOT NULL,
                message TEXT NOT NULL,
                line INTEGER NOT NULL,
                severity TEXT NOT NULL,
                category TEXT NOT NULL,
                source TEXT NOT NULL,
                filename TEXT NOT NULL,
                status TEXT NOT NULL DEFAULT 'open',
                created_at TEXT DEFAULT CURRENT_TIMESTAMP,
                FOREIGN KEY (analysis_id)
                    REFERENCES analysis_runs (analysis_id),
                FOREIGN KEY (project_id)
                    REFERENCES projects (project_id)
            )
        """)


def save_analysis_run(
    project_id: str,
    files_analyzed: int,
    files_skipped: int,
    findings: list[dict],
    summary: dict,
    started_at: str,
    finished_at: str,
) -> str:
    """Save an analysis run and all its findings."""
    initialize_analysis_tables()

    analysis_id = str(uuid.uuid4())

    with sqlite3.connect(DATABASE_PATH) as connection:
        connection.execute(
            """
            INSERT INTO analysis_runs (
                analysis_id, project_id, status,
                files_analyzed, files_skipped, bugs_found,
                critical_count, high_count,
                medium_count, low_count,
                started_at, finished_at
            )
            VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
            """,
            (
                analysis_id,
                project_id,
                "completed",
                files_analyzed,
                files_skipped,
                summary["total"],
                summary["critical"],
                summary["high"],
                summary["medium"],
                summary["low"],
                started_at,
                finished_at,
            ),
        )

        for finding in findings:
            connection.execute(
                """
                INSERT INTO analysis_findings (
                    finding_id, analysis_id, project_id,
                    rule_id, title, message, line,
                    severity, category, source, filename
                )
                VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
                """,
                (
                    str(uuid.uuid4()),
                    analysis_id,
                    project_id,
                    finding["rule_id"],
                    finding["title"],
                    finding["message"],
                    finding["line"],
                    finding["severity"],
                    finding["category"],
                    finding["source"],
                    finding["filename"],
                ),
            )

    return analysis_id


def list_analysis_runs() -> list[dict]:
    """Return saved analysis history."""
    initialize_analysis_tables()

    with sqlite3.connect(DATABASE_PATH) as connection:
        connection.row_factory = sqlite3.Row

        rows = connection.execute("""
            SELECT
                a.analysis_id,
                a.project_id,
                p.name AS project_name,
                a.status,
                a.files_analyzed,
                a.bugs_found,
                a.critical_count,
                a.high_count,
                a.medium_count,
                a.low_count,
                a.started_at,
                a.finished_at
            FROM analysis_runs AS a
            JOIN projects AS p
                ON p.project_id = a.project_id
            ORDER BY a.started_at DESC, a.analysis_id DESC
        """).fetchall()

    return [dict(row) for row in rows]


def list_bug_findings(project_id: str | None = None) -> list[dict]:
    """Return findings from the latest analysis of each project."""
    initialize_analysis_tables()

    query = """
        SELECT
            f.finding_id,
            f.analysis_id,
            f.project_id,
            p.name AS project_name,
            f.rule_id,
            f.title,
            f.message,
            f.line,
            f.severity,
            f.category,
            f.source,
            f.filename,
            f.status,
            f.created_at
        FROM analysis_findings AS f
        JOIN projects AS p
            ON p.project_id = f.project_id
        WHERE f.analysis_id = (
            SELECT a.analysis_id
            FROM analysis_runs AS a
            WHERE a.project_id = f.project_id
            ORDER BY a.started_at DESC, a.analysis_id DESC
            LIMIT 1
        )
    """

    parameters = ()

    if project_id:
        query += " AND f.project_id = ?"
        parameters = (project_id,)

    query += " ORDER BY f.created_at DESC"

    with sqlite3.connect(DATABASE_PATH) as connection:
        connection.row_factory = sqlite3.Row
        rows = connection.execute(query, parameters).fetchall()

    return [dict(row) for row in rows]


def get_analysis_trends(project_id: str | None = None) -> list[dict]:
    """Return date-wise analysis and bug detection trends."""
    initialize_analysis_tables()

    query = """
        SELECT
            substr(started_at, 1, 10) AS analysis_date,
            COUNT(*) AS analyses_count,
            SUM(files_analyzed) AS files_analyzed,
            SUM(bugs_found) AS bugs_detected
        FROM analysis_runs
    """

    parameters = ()

    if project_id:
        query += " WHERE project_id = ?"
        parameters = (project_id,)

    query += """
        GROUP BY substr(started_at, 1, 10)
        ORDER BY analysis_date ASC
    """

    with sqlite3.connect(DATABASE_PATH) as connection:
        connection.row_factory = sqlite3.Row
        rows = connection.execute(query, parameters).fetchall()

    return [dict(row) for row in rows]


def get_analysis_insights(project_id: str | None = None) -> dict:
    """
    Return historical analysis totals and current finding insights.

    Historical totals count every completed analysis run.
    Severity and status counts use findings from the latest analysis
    of each included project.
    """
    initialize_analysis_tables()

    with sqlite3.connect(DATABASE_PATH) as connection:
        connection.row_factory = sqlite3.Row

        scope = ""
        parameters = ()

        if project_id:
            scope = " WHERE project_id = ?"
            parameters = (project_id,)

        totals = connection.execute(
            f"""
            SELECT
                COUNT(*) AS total_analyses,
                COUNT(DISTINCT project_id) AS projects_analyzed,
                COALESCE(SUM(files_analyzed), 0) AS files_analyzed,
                COALESCE(SUM(bugs_found), 0) AS historical_bugs_detected
            FROM analysis_runs
            {scope}
            """,
            parameters,
        ).fetchone()

        latest_findings_query = """
            SELECT
                f.severity,
                f.status
            FROM analysis_findings AS f
            WHERE f.analysis_id = (
                SELECT a.analysis_id
                FROM analysis_runs AS a
                WHERE a.project_id = f.project_id
                ORDER BY a.started_at DESC, a.analysis_id DESC
                LIMIT 1
            )
        """

        finding_parameters = ()

        if project_id:
            latest_findings_query += " AND f.project_id = ?"
            finding_parameters = (project_id,)

        latest_findings = connection.execute(
            latest_findings_query,
            finding_parameters,
        ).fetchall()

        severity_breakdown = {
            "critical": 0,
            "high": 0,
            "medium": 0,
            "low": 0,
        }

        status_breakdown = {
            "open": 0,
            "fixed": 0,
        }

        for finding in latest_findings:
            severity = (finding["severity"] or "").lower()
            status = (finding["status"] or "").lower()

            if severity in severity_breakdown:
                severity_breakdown[severity] += 1

            if status in status_breakdown:
                status_breakdown[status] += 1

        project_query = """
            SELECT
                a.project_id,
                p.name AS project_name,
                a.analysis_id,
                a.status AS analysis_status,
                a.files_analyzed,
                a.bugs_found,
                a.critical_count,
                a.high_count,
                a.medium_count,
                a.low_count,
                a.started_at
            FROM analysis_runs AS a
            JOIN projects AS p
                ON p.project_id = a.project_id
            WHERE a.analysis_id = (
                SELECT latest.analysis_id
                FROM analysis_runs AS latest
                WHERE latest.project_id = a.project_id
                ORDER BY latest.started_at DESC, latest.analysis_id DESC
                LIMIT 1
            )
        """

        project_parameters = ()

        if project_id:
            project_query += " AND a.project_id = ?"
            project_parameters = (project_id,)

        project_query += " ORDER BY a.started_at DESC"

        project_rows = connection.execute(
            project_query,
            project_parameters,
        ).fetchall()

        projects = [dict(row) for row in project_rows]

    return {
        "summary": dict(totals),
        "severity_breakdown": severity_breakdown,
        "status_breakdown": status_breakdown,
        "current_findings_count": len(latest_findings),
        "projects": projects,
        "trends": get_analysis_trends(project_id),
    }
