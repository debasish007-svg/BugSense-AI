
import { request } from "./client";
import type { BugReport } from "./types";

interface BackendBugFinding {
  finding_id: string;
  analysis_id: string;
  project_id: string;
  project_name: string;
  rule_id: string;
  title: string;
  message: string;
  line: number;
  severity: BugReport["severity"];
  category: string;
  source: string;
  filename: string;
  status: BugReport["status"];
  created_at: string;
}

export async function listBugs(projectId?: string): Promise<BugReport[]> {
  const query = projectId
    ? `?project_id=${encodeURIComponent(projectId)}`
    : "";

  const findings = await request<BackendBugFinding[]>(
    `/api/bugs/${query}`
  );

  return findings.map((finding) => ({
    id: finding.finding_id,
    projectId: finding.project_id,
    analysisId: finding.analysis_id,
    title: finding.title,
    description: finding.message,
    filePath: finding.filename,
    lineNumber: finding.line,
    severity: finding.severity,
    status: finding.status,
    category: finding.category,
    createdAt: finding.created_at,
  }));
}
