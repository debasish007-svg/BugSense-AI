
import type { AnalysisRun } from "./types";

const API_BASE_URL =
  import.meta.env.VITE_API_BASE_URL || "http://127.0.0.1:8000";

export interface AnalysisFinding {
  rule_id: string;
  title: string;
  message: string;
  line: number;
  severity: "critical" | "high" | "medium" | "low" | "info";
  category: string;
  source: string;
  filename: string;
}

export interface AnalysisSummary {
  total: number;
  critical: number;
  high: number;
  medium: number;
  low: number;
}

export interface AnalysisResult {
  analysis_id: string;
  project_id: string;
  files_analyzed: number;
  files_skipped: number;
  findings: AnalysisFinding[];
  summary: AnalysisSummary;
  analysis_type: string;
}

interface BackendAnalysisRun {
  analysis_id: string;
  project_id: string;
  project_name: string;
  status: string;
  files_analyzed: number;
  files_skipped?: number;
  bugs_found: number;
  critical_count?: number;
  high_count?: number;
  medium_count?: number;
  low_count?: number;
  started_at: string;
  finished_at?: string;
}

function calculateDuration(
  startedAt?: string,
  finishedAt?: string,
): number | undefined {
  if (!startedAt || !finishedAt) return undefined;

  const start = new Date(startedAt).getTime();
  const finish = new Date(finishedAt).getTime();

  if (
    Number.isNaN(start) ||
    Number.isNaN(finish) ||
    finish < start
  ) {
    return undefined;
  }

  return finish - start;
}

export async function runProjectAnalysis(
  projectId: string,
): Promise<AnalysisResult> {
  const response = await fetch(
    `${API_BASE_URL}/api/analysis/projects/${encodeURIComponent(projectId)}/run`,
    { method: "POST" },
  );

  const result = await response.json();

  if (!response.ok) {
    throw new Error(result.detail || "Unable to analyze this project.");
  }

  return result as AnalysisResult;
}

export async function listAnalyses(): Promise<AnalysisRun[]> {
  const response = await fetch(`${API_BASE_URL}/api/analyses/`);

  const result = await response.json();

  if (!response.ok) {
    throw new Error(
      result.detail || "Unable to load analysis history.",
    );
  }

  const backendRuns = result as BackendAnalysisRun[];

  return backendRuns.map((run) => ({
    id: run.analysis_id,
    projectId: run.project_id,
    projectName: run.project_name,
    status: run.status as AnalysisRun["status"],
    filesAnalyzed: run.files_analyzed,
    bugsFound: run.bugs_found,
    startedAt: run.started_at,
    finishedAt: run.finished_at,
    durationMs: calculateDuration(
      run.started_at,
      run.finished_at,
    ),
  }));
}
