import { API_BASE_URL } from "./api";

// Shared HTTP client for the BugSense AI API.
// The /api/* routes beyond /api/health are planned but not implemented in
// backend/main.py yet; calls will fail until they exist, and pages surface
// that honestly.

export async function request<T>(path: string, init?: RequestInit): Promise<T> {
  const response = await fetch(`${API_BASE_URL}${path}`, {
    headers: { "Content-Type": "application/json" },
    ...init,
  });

  if (!response.ok) {
    throw new Error(`Request failed: ${response.status} ${response.statusText}`);
  }

  return response.json() as Promise<T>;
}
