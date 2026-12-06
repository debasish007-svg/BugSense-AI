
import { request } from "./client";

export interface FixPreview {
  finding_id: string;
  rule_id: string;
  title: string;
  message: string;
  filename: string;
  line: number;
  severity: string;
  original_snippet: string;
  suggested_code: string | null;
  suggestion_type: string;
  explanation: string;
  source: string;
  automatic_apply_enabled: boolean;
}

export interface ApplyFixResult {
  success: boolean;
  message: string;
  filename: string;
  backup_created: boolean;
}

export async function getFixPreview(
  findingId: string,
): Promise<FixPreview> {
  return request<FixPreview>(
    `/api/bugs/${encodeURIComponent(findingId)}/fix-preview`,
  );
}

export async function applySuggestedFix(
  findingId: string,
): Promise<ApplyFixResult> {
  return request<ApplyFixResult>(
    `/api/bugs/${encodeURIComponent(findingId)}/apply-fix`,
    {
      method: "POST",
    },
  );
}
