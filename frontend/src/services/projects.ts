
import { request } from "./client";
import type { CreateProjectInput, Project, ProjectStatus } from "./types";

interface BackendProject {
  project_id: string;
  name: string;
  status: string;
  file_count: number;
  created_at?: string;
  description?: string;
  repository_url?: string;
  language?: string;
}

interface BackendAnalysis {
  analysis_id: string;
  project_id: string;
  status?: string;
  bugs_found?: number;
  critical_count?: number;
  started_at?: string;
  finished_at?: string;
}

function mapProject(
  data: BackendProject,
  latestAnalysis?: BackendAnalysis,
): Project {
  const allowedStatuses: ProjectStatus[] = [
    "created",
    "active",
    "archived",
    "analyzing",
  ];

  const status: ProjectStatus = allowedStatuses.includes(
    data.status as ProjectStatus,
  )
    ? (data.status as ProjectStatus)
    : "created";

  return {
    id: data.project_id,
    name: data.name,
    status,
    fileCount: data.file_count ?? 0,
    bugCount: latestAnalysis?.bugs_found ?? 0,
    criticalCount: latestAnalysis?.critical_count ?? 0,
    createdAt: data.created_at ?? "",
    updatedAt: latestAnalysis?.finished_at ?? data.created_at ?? "",
    lastAnalyzedAt:
      latestAnalysis?.finished_at ?? latestAnalysis?.started_at,
    description: data.description,
    repositoryUrl: data.repository_url,
    language: data.language,
  };
}

function getLatestAnalyses(
  analyses: BackendAnalysis[],
): Map<string, BackendAnalysis> {
  const latestByProject = new Map<string, BackendAnalysis>();

  for (const analysis of analyses) {
    const existing = latestByProject.get(analysis.project_id);

    const currentTime = new Date(
      analysis.started_at ?? analysis.finished_at ?? 0,
    ).getTime();

    const existingTime = existing
      ? new Date(
          existing.started_at ?? existing.finished_at ?? 0,
        ).getTime()
      : -1;

    if (!existing || currentTime >= existingTime) {
      latestByProject.set(analysis.project_id, analysis);
    }
  }

  return latestByProject;
}

export async function listProjects(): Promise<Project[]> {
  const response = await request<BackendProject[]>("/api/projects/");

  let analyses: BackendAnalysis[] = [];

  try {
    analyses = await request<BackendAnalysis[]>("/api/analyses/");
  } catch {
    // Keep the projects page usable if analysis history is unavailable.
    analyses = [];
  }

  const latestAnalyses = getLatestAnalyses(analyses);

  return response.map((project) =>
    mapProject(project, latestAnalyses.get(project.project_id)),
  );
}

export async function getProject(id: string): Promise<Project> {
  const projects = await listProjects();
  const project = projects.find((item) => item.id === id);

  if (!project) {
    throw new Error("Project not found.");
  }

  return project;
}

export async function createProject(
  input: CreateProjectInput,
): Promise<Project> {
  const response = await request<BackendProject>("/api/projects/", {
    method: "POST",
    body: JSON.stringify({
      name: input.name,
    }),
  });

  return mapProject(response);
}
