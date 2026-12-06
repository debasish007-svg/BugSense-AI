
import { request } from "./client";

export interface AnalysisInsights {
  summary: {
    total_analyses: number;
    projects_analyzed: number;
    files_analyzed: number;
    historical_bugs_detected: number;
  };

  severity_breakdown: {
    critical: number;
    high: number;
    medium: number;
    low: number;
  };

  status_breakdown: {
    open: number;
    fixed: number;
  };

  current_findings_count: number;

  projects: Array<{
    project_id: string;
    project_name: string;
    analysis_id: string;
    analyzed_at: string;
    files_analyzed: number;
    bugs_detected: number;
  }>;

  trends: Array<{
    date: string;
    analyses_count: number;
    files_analyzed: number;
    bugs_detected: number;
  }>;
}

export interface AnalysisTrend {
  date: string;
  analyses_count: number;
  files_analyzed: number;
  bugs_detected: number;
}

export async function getAnalysisInsights(
  projectId?: string,
): Promise<AnalysisInsights> {
  const query = projectId
    ? `?project_id=${encodeURIComponent(projectId)}`
    : "";

  return request<AnalysisInsights>(`/api/insights/${query}`);
}

export async function getAnalysisTrends(
  projectId?: string,
): Promise<AnalysisTrend[]> {
  const query = projectId
    ? `?project_id=${encodeURIComponent(projectId)}`
    : "";

  return request<AnalysisTrend[]>(`/api/insights/trends${query}`);
}
