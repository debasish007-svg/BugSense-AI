
import { useEffect, useState } from "react";
import { Link, useParams } from "react-router-dom";
import {
  Badge,
  ErrorState,
  LoadingSkeleton,
} from "../components/ui";
import { getProject } from "../services/projects";
import {
  listProjectFiles,
  formatFileSize,
} from "../services/projectFiles";
import {
  runProjectAnalysis,
} from "../services/analysis";
import type {
  AnalysisResult,
  AnalysisFinding,
} from "../services/analysis";
import { useAsyncData } from "../hooks/useAsyncData";
import type { Project } from "../services/types";
import "./pages.css";

const API_BASE_URL =
  import.meta.env.VITE_API_BASE_URL || "http://127.0.0.1:8000";

const ALLOWED_EXTENSIONS = [
  ".py", ".js", ".jsx", ".ts", ".tsx", ".java",
  ".c", ".cpp", ".h", ".cs", ".go", ".rs",
];

const MAX_FILE_SIZE = 2 * 1024 * 1024;

interface ProjectHealth {
  project_id: string;
  project_name: string;
  health_score: number | null;
  health_status: string;
  risk_level: string;
  files_analyzed: number;
  bugs_found: number;
  critical_count: number;
  high_count: number;
  medium_count: number;
  low_count: number;
  analyzed_at?: string;
  message: string;
}

function getRiskTone(
  risk: string,
): "danger" | "warning" | "success" | "neutral" {
  if (risk === "critical" || risk === "high") return "danger";
  if (risk === "medium") return "warning";
  if (risk === "low") return "success";
  return "neutral";
}

function formatDate(value?: string) {
  if (!value) return "—";

  const date = new Date(value);

  return Number.isNaN(date.getTime())
    ? "—"
    : date.toLocaleString();
}

function getFileExtension(filename: string) {
  return filename.slice(filename.lastIndexOf(".")).toLowerCase();
}

function getSeverityTone(
  severity: AnalysisFinding["severity"],
): "danger" | "warning" | "success" | "neutral" {
  if (severity === "critical" || severity === "high") return "danger";
  if (severity === "medium") return "warning";
  if (severity === "low") return "success";
  return "neutral";
}

export function ProjectDetailPage() {
  const { id } = useParams<{ id: string }>();

  const project = useAsyncData(
    () => getProject(id ?? ""),
    [id],
  );

  const files = useAsyncData(
    () => listProjectFiles(id ?? ""),
    [id],
  );

  const [selectedFile, setSelectedFile] = useState<File | null>(null);
  const [uploading, setUploading] = useState(false);
  const [uploadError, setUploadError] = useState<string | null>(null);
  const [uploadMessage, setUploadMessage] = useState<string | null>(null);

  const [analyzing, setAnalyzing] = useState(false);
  const [analysisError, setAnalysisError] = useState<string | null>(null);
  const [analysisResult, setAnalysisResult] =
    useState<AnalysisResult | null>(null);
  const [mode, setMode] = useState<"beginner" | "developer">("beginner");

  const [health, setHealth] = useState<ProjectHealth | null>(null);
  const [healthLoading, setHealthLoading] = useState(true);
  const [healthError, setHealthError] = useState<string | null>(null);

  // Load project health and refresh it after a new analysis.
  useEffect(() => {
    let cancelled = false;

    async function loadProjectHealth() {
      if (!id) {
        setHealthLoading(false);
        return;
      }

      setHealthLoading(true);
      setHealthError(null);

      try {
        const response = await fetch(
          `${API_BASE_URL}/api/health/projects/${encodeURIComponent(id)}`,
        );

        const result = await response.json();

        if (!response.ok) {
          throw new Error(
            result.detail || "Unable to load project health.",
          );
        }

        if (!cancelled) {
          setHealth(result as ProjectHealth);
        }
      } catch (error) {
        if (!cancelled) {
          setHealthError(
            error instanceof Error
              ? error.message
              : "Unable to load project health.",
          );
          setHealth(null);
        }
      } finally {
        if (!cancelled) {
          setHealthLoading(false);
        }
      }
    }

    loadProjectHealth();

    return () => {
      cancelled = true;
    };
  }, [id, analysisResult]);

  async function handleUpload() {
    if (!selectedFile || !id) return;

    setUploadError(null);
    setUploadMessage(null);

    const extension = getFileExtension(selectedFile.name);

    if (!ALLOWED_EXTENSIONS.includes(extension)) {
      setUploadError(
        "Unsupported file type. Please select a supported source-code file.",
      );
      return;
    }

    if (selectedFile.size === 0) {
      setUploadError("The selected file is empty.");
      return;
    }

    if (selectedFile.size > MAX_FILE_SIZE) {
      setUploadError("File is too large. Maximum allowed size is 2 MB.");
      return;
    }

    setUploading(true);

    try {
      const formData = new FormData();
      formData.append("file", selectedFile);

      const response = await fetch(
        `${API_BASE_URL}/api/upload/projects/${encodeURIComponent(id)}/upload`,
        {
          method: "POST",
          body: formData,
        },
      );

      const result = await response.json();

      if (!response.ok) {
        throw new Error(
          result.detail || "File upload failed. Please try again.",
        );
      }

      setUploadMessage(`${selectedFile.name} uploaded successfully.`);
      setSelectedFile(null);
      setAnalysisResult(null);

      const fileInput = document.getElementById(
        "project-code-file",
      ) as HTMLInputElement | null;

      if (fileInput) fileInput.value = "";

      await Promise.all([
        project.reload(),
        files.reload(),
      ]);
    } catch (error) {
      setUploadError(
        error instanceof Error
          ? error.message
          : "Something went wrong during upload.",
      );
    } finally {
      setUploading(false);
    }
  }

  async function handleAnalysis() {
    if (!id) return;

    setAnalyzing(true);
    setAnalysisError(null);
    setAnalysisResult(null);

    try {
      const result = await runProjectAnalysis(id);
      setAnalysisResult(result);
    } catch (error) {
      setAnalysisError(
        error instanceof Error
          ? error.message
          : "Analysis failed. Please try again.",
      );
    } finally {
      setAnalyzing(false);
    }
  }

  if (project.loading) {
    return (
      <div className="page">
        <LoadingSkeleton rows={5} />
      </div>
    );
  }

  if (project.error || !project.data) {
    return (
      <div className="page">
        <ErrorState
          title="Project not found"
          description={`Could not load this project: ${project.error ?? "No project data found."}`}
          action={
            <Link className="btn btn--secondary" to="/projects">
              Back to Projects
            </Link>
          }
        />
      </div>
    );
  }

  const p: Project = project.data;

  return (
    <div className="page">
      <header className="page__header">
        <Link to="/projects" className="page__back">
          ← Projects
        </Link>

        <div className="page__header-row">
          <h1>{p.name}</h1>
          <Badge tone={p.status === "active" ? "success" : "neutral"}>
            {p.status}
          </Badge>
        </div>

        <p className="page__subtitle">
          Your project workspace. Upload source code to get started with BugSense AI.
        </p>

        <dl className="detail-grid">
          <div>
            <dt>Language</dt>
            <dd>{p.language ?? "—"}</dd>
          </div>
          <div>
            <dt>Repository</dt>
            <dd>{p.repositoryUrl ?? "—"}</dd>
          </div>
          <div>
            <dt>Uploaded files</dt>
            <dd>{p.fileCount}</dd>
          </div>
          <div>
            <dt>Bugs detected</dt>
            <dd>{p.bugCount}</dd>
          </div>
          <div>
            <dt>Critical issues</dt>
            <dd>{p.criticalCount}</dd>
          </div>
          <div>
            <dt>Created</dt>
            <dd>{formatDate(p.createdAt)}</dd>
          </div>
        </dl>
      </header>

      {/* Project Health Score */}
      <section className="page__section">
        <div className="page__section-header">
          <div>
            <h2>Project Health Score</h2>
            <p className="page__subtitle">
              A rule-based score calculated from the latest static analysis.
            </p>
          </div>

          {health && (
            <Badge tone={getRiskTone(health.risk_level)}>
              {health.risk_level} risk
            </Badge>
          )}
        </div>

        {healthLoading ? (
          <LoadingSkeleton rows={2} />
        ) : healthError ? (
          <ErrorState
            title="Couldn't load project health"
            description={healthError}
          />
        ) : !health || health.health_score === null ? (
          <p className="page__subtitle">
            {health?.message ?? "Run code analysis to calculate project health."}
          </p>
        ) : (
          <>
            <div
              style={{
                display: "grid",
                gridTemplateColumns: "repeat(auto-fit, minmax(min(100%, 240px), 1fr))",
                gap: "24px",
                alignItems: "center",
                padding: "20px",
                marginBottom: "20px",
                border: "1px solid var(--border-color, #2b3550)",
                borderRadius: "12px",
                background: "var(--surface-color, rgba(255,255,255,0.02))",
              }}
            >
              <div>
                <p className="page__subtitle" style={{ margin: "0 0 8px" }}>
                  Overall project health
                </p>
                <strong style={{ fontSize: "2rem" }}>
                  {health.health_score}
                  <span style={{ fontSize: "1rem", opacity: 0.7 }}>/100</span>
                </strong>
                <p className="page__subtitle" style={{ margin: "6px 0 0" }}>
                  {health.health_status.replace(/_/g, " ")}
                </p>
              </div>

              <div>
                <div
                  role="progressbar"
                  aria-label="Project health score"
                  aria-valuemin={0}
                  aria-valuemax={100}
                  aria-valuenow={health.health_score}
                  style={{
                    height: "14px",
                    overflow: "hidden",
                    borderRadius: "999px",
                    background: "var(--border-color, #2b3550)",
                  }}
                >
                  <div
                    style={{
                      width: `${Math.max(0, Math.min(100, health.health_score))}%`,
                      height: "100%",
                      borderRadius: "999px",
                      background:
                        health.risk_level === "low"
                          ? "#36A779"
                          : health.risk_level === "medium"
                            ? "#D6A33D"
                            : "#D65A5A",
                      transition: "width 250ms ease",
                    }}
                  />
                </div>
                <p className="page__subtitle" style={{ margin: "8px 0 0" }}>
                  Score based on the latest static analysis
                </p>
              </div>
            </div>

            <div
              style={{
                padding: "20px",
                marginBottom: "20px",
                border: "1px solid var(--border-color, #2b3550)",
                borderRadius: "12px",
              }}
            >
              <h3 style={{ marginTop: 0 }}>Finding severity breakdown</h3>
              {(
                [
                  { label: "Critical", count: health.critical_count, color: "#D65A5A" },
                  { label: "High", count: health.high_count, color: "#E58A45" },
                  { label: "Medium", count: health.medium_count, color: "#D6A33D" },
                  { label: "Low", count: health.low_count, color: "#36A779" },
                ] as const
              ).map((item) => {
                const percentage =
                  health.bugs_found > 0
                    ? (item.count / health.bugs_found) * 100
                    : 0;

                return (
                  <div
                    key={item.label}
                    style={{
                      display: "grid",
                      gridTemplateColumns: "76px minmax(80px, 1fr) 28px",
                      alignItems: "center",
                      gap: "12px",
                      margin: "12px 0",
                    }}
                  >
                    <span>{item.label}</span>
                    <div
                      style={{
                        height: "9px",
                        overflow: "hidden",
                        borderRadius: "999px",
                        background: "var(--border-color, #2b3550)",
                      }}
                    >
                      <div
                        style={{
                          width: `${percentage}%`,
                          height: "100%",
                          borderRadius: "999px",
                          background: item.color,
                        }}
                      />
                    </div>
                    <strong style={{ textAlign: "right" }}>{item.count}</strong>
                  </div>
                );
              })}
            </div>

            <div className="detail-grid">
              <div>
                <dt>Health score</dt>
                <dd>
                  <strong>{health.health_score}/100</strong>
                </dd>
              </div>

              <div>
                <dt>Health status</dt>
                <dd>{health.health_status.replace(/_/g, " ")}</dd>
              </div>

              <div>
                <dt>Files analyzed</dt>
                <dd>{health.files_analyzed}</dd>
              </div>

              <div>
                <dt>Total findings</dt>
                <dd>{health.bugs_found}</dd>
              </div>

              <div>
                <dt>Critical</dt>
                <dd>{health.critical_count}</dd>
              </div>

              <div>
                <dt>High</dt>
                <dd>{health.high_count}</dd>
              </div>

              <div>
                <dt>Medium</dt>
                <dd>{health.medium_count}</dd>
              </div>

              <div>
                <dt>Low</dt>
                <dd>{health.low_count}</dd>
              </div>

              <div>
                <dt>Last analyzed</dt>
                <dd>{formatDate(health.analyzed_at)}</dd>
              </div>
            </div>

            <p className="page__subtitle">
              {health.message} This score is a project-health indicator,
              not a security certification or a guarantee that the code is bug-free.
            </p>
          </>
        )}
      </section>

      <section className="page__section">
        <div className="page__section-header">
          <h2>Upload source code</h2>
        </div>

        <div className="form">
          <label className="form__field" htmlFor="project-code-file">
            <span>Select a source-code file</span>

            <input
              id="project-code-file"
              className="form__input"
              type="file"
              accept={ALLOWED_EXTENSIONS.join(",")}
              onChange={(event) => {
                setSelectedFile(event.target.files?.[0] ?? null);
                setUploadError(null);
                setUploadMessage(null);
              }}
              disabled={uploading}
            />
          </label>

          <p className="page__subtitle">
            Supported: Python, JavaScript, TypeScript, Java, C, C++, C#, Go and Rust.
            Maximum file size: 2 MB.
          </p>

          {selectedFile && (
            <p>
              Selected: <strong>{selectedFile.name}</strong>
              {" "}({formatFileSize(selectedFile.size)})
            </p>
          )}

          {uploadError && (
            <p className="form__error" role="alert">
              {uploadError}
            </p>
          )}

          {uploadMessage && (
            <p role="status">{uploadMessage}</p>
          )}

          <div className="form__actions">
            <button
              className="btn btn--primary"
              type="button"
              onClick={handleUpload}
              disabled={!selectedFile || uploading}
            >
              {uploading ? "Uploading..." : "Upload file"}
            </button>
          </div>
        </div>
      </section>

      <section className="page__section">
        <div className="page__section-header">
          <h2>Project files</h2>
          <Badge>{p.fileCount} files</Badge>
        </div>

        {files.loading ? (
          <LoadingSkeleton rows={3} />
        ) : files.error ? (
          <ErrorState
            title="Couldn't load project files"
            description={String(files.error)}
            action={
              <button
                className="btn btn--secondary"
                onClick={files.reload}
              >
                Retry
              </button>
            }
          />
        ) : !files.data || files.data.length === 0 ? (
          <p className="page__subtitle">
            No files uploaded yet. Select a source-code file above to get started.
          </p>
        ) : (
          <div className="project-files-list">
            {files.data.map((file) => (
              <div className="project-file-row" key={file.file_id}>
                <div>
                  <strong>{file.original_filename}</strong>
                  <p className="page__subtitle">
                    {formatFileSize(file.size_bytes)}
                    {" · "}
                    Uploaded {formatDate(file.created_at)}
                  </p>
                </div>

                <Badge tone="success">Uploaded</Badge>
              </div>
            ))}
          </div>
        )}
      </section>

      <section className="page__section">
        <div className="page__section-header">
          <div>
            <h2>Code analysis</h2>
            <p className="page__subtitle">
              Find potential problems in your uploaded Python code.
            </p>
          </div>

          <Badge tone="neutral">Static analysis</Badge>
        </div>

        <div className="form">
          <p className="page__subtitle">
            BugSense AI checks your code for common issues without executing it.
            Currently, Python files are supported for analysis.
          </p>

          <div className="form__actions">
            <button
              className="btn btn--primary"
              type="button"
              onClick={handleAnalysis}
              disabled={analyzing || !files.data || files.data.length === 0}
            >
              {analyzing ? "Analyzing project..." : "Analyze project"}
            </button>
          </div>

          {analyzing && (
            <div role="status" aria-live="polite">
              <LoadingSkeleton rows={3} />
              <p className="page__subtitle">
                Checking your uploaded Python files. This may take a moment.
              </p>
            </div>
          )}

          {analysisError && (
            <p className="form__error" role="alert">
              {analysisError}
            </p>
          )}
        </div>

        {analysisResult && (
          <div className="form">
            <h3>Analysis summary</h3>

            <p role="status">
              Checked {analysisResult.files_analyzed} Python file(s).
              {" "}
              Skipped {analysisResult.files_skipped} unsupported or unavailable file(s).
            </p>

            <div className="detail-grid">
              <div>
                <dt>Total findings</dt>
                <dd>{analysisResult.summary.total}</dd>
              </div>

              <div>
                <dt>Critical</dt>
                <dd>{analysisResult.summary.critical}</dd>
              </div>

              <div>
                <dt>High</dt>
                <dd>{analysisResult.summary.high}</dd>
              </div>

              <div>
                <dt>Medium</dt>
                <dd>{analysisResult.summary.medium}</dd>
              </div>

              <div>
                <dt>Low</dt>
                <dd>{analysisResult.summary.low}</dd>
              </div>
            </div>

            <div className="page__section-header">
              <h3>Findings</h3>

              <div className="form__actions">
                <button
                  type="button"
                  className={`btn ${mode === "beginner" ? "btn--primary" : "btn--secondary"}`}
                  onClick={() => setMode("beginner")}
                  aria-pressed={mode === "beginner"}
                >
                  Beginner mode
                </button>

                <button
                  type="button"
                  className={`btn ${mode === "developer" ? "btn--primary" : "btn--secondary"}`}
                  onClick={() => setMode("developer")}
                  aria-pressed={mode === "developer"}
                >
                  Developer mode
                </button>
              </div>
            </div>

            {analysisResult.findings.length === 0 ? (
              <p role="status">
                No issues were detected by the current static checks.
                This does not guarantee that the code is bug-free.
              </p>
            ) : (
              <div className="project-files-list">
                {analysisResult.findings.map((finding, index) => (
                  <article
                    className="project-file-row"
                    key={`${finding.rule_id}-${finding.filename}-${finding.line}-${index}`}
                  >
                    <div>
                      <div className="page__header-row">
                        <strong>{finding.title}</strong>

                        <Badge tone={getSeverityTone(finding.severity)}>
                          {finding.severity}
                        </Badge>
                      </div>

                      <p className="page__subtitle">
                        {finding.filename} · Line {finding.line}
                      </p>

                      <p>{finding.message}</p>

                      {mode === "developer" && (
                        <p className="page__subtitle">
                          Rule: {finding.rule_id}
                          {" · "}
                          Category: {finding.category}
                          {" · "}
                          Evidence: {finding.source}
                        </p>
                      )}
                    </div>
                  </article>
                ))}
              </div>
            )}
          </div>
        )}
      </section>
    </div>
  );
}
