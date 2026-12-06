
const API_BASE_URL =
  import.meta.env.VITE_API_BASE_URL || "http://127.0.0.1:8000";

export interface ProjectFile {
  file_id: string;
  project_id: string;
  original_filename: string;
  stored_filename: string;
  size_bytes: number;
  created_at: string;
}

export async function listProjectFiles(
  projectId: string,
): Promise<ProjectFile[]> {
  const response = await fetch(
    `${API_BASE_URL}/api/projects/${encodeURIComponent(projectId)}/files`,
  );

  const result = await response.json();

  if (!response.ok) {
    throw new Error(
      result.detail || "Unable to load project files.",
    );
  }

  return result as ProjectFile[];
}

export function formatFileSize(bytes: number): string {
  if (bytes < 1024) return `${bytes} B`;
  if (bytes < 1024 * 1024) return `${(bytes / 1024).toFixed(1)} KB`;

  return `${(bytes / (1024 * 1024)).toFixed(2)} MB`;
}
