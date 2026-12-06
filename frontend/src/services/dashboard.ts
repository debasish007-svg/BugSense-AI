import { request } from "./client";
import type { DashboardStats, RecentActivityItem } from "./types";

// Dashboard API — planned endpoints, not yet implemented in backend/main.py.

export async function getDashboardStats(): Promise<DashboardStats> {
  return request<DashboardStats>("/api/dashboard/stats");
}

export async function getRecentActivity(): Promise<RecentActivityItem[]> {
  return request<RecentActivityItem[]>("/api/dashboard/activity");
}
