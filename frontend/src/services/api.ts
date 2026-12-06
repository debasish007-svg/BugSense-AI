
export const API_BASE_URL =
  import.meta.env.VITE_API_BASE_URL ||
  "https://bugsense-ai-6n7p.onrender.com";

export interface HealthResponse {
  status: string;
  application: string;
  version: string;
}

export async function checkBackendHealth(): Promise<HealthResponse> {
  const response = await fetch(`${API_BASE_URL}/api/health`);

  if (!response.ok) {
    throw new Error(`Backend request failed: ${response.status}`);
  }

  return response.json();
}
