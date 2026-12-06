
export type ProjectStatus = "created" | "active" | "archived" | "analyzing";

export interface Project {
  id: string;
  name: string;
  description?: string;
  repositoryUrl?: string;
  language?: string;
  status: ProjectStatus;
  fileCount: number;
  bugCount: number;
  criticalCount: number;
  createdAt: string;
  updatedAt: string;
  lastAnalyzedAt?: string;
}

export interface CreateProjectInput {
  name: string;
  description?: string;
  repositoryUrl?: string;
  language?: string;
}

export type BugSeverity = "critical" | "high" | "medium" | "low" | "info";
export type BugStatus = "open" | "in_progress" | "fixed" | "ignored";

export interface BugReport {
  id: string;
  projectId: string;
  analysisId?: string;
  title: string;
  description?: string;
  filePath?: string;
  lineNumber?: number;
  severity: BugSeverity;
  status: BugStatus;
  category?: string;
  createdAt: string;
}

export type AnalysisStatus = "pending" | "running" | "completed" | "failed";

export interface AnalysisRun {
  id: string;
  projectId: string;
  projectName?: string;
  status: AnalysisStatus;
  filesAnalyzed: number;
  bugsFound: number;
  startedAt: string;
  finishedAt?: string;
  durationMs?: number;
  errorMessage?: string;
}

export interface DashboardStats {
  totalProjects: number;
  filesAnalyzed: number;
  bugsDetected: number;
  criticalIssues: number;
}

export interface RecentActivityItem {
  id: string;
  type: "analysis" | "bug" | "project";
  message: string;
  timestamp: string;
}
