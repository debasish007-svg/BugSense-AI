import { useState } from "react";
import { Link } from "react-router-dom";
import {
  Badge,
  EmptyState,
  ErrorState,
  LoadingSkeleton,
} from "../components/ui";
import { listProjects } from "../services/projects";
import {
  listProjectFiles,
  formatFileSize,
} from "../services/projectFiles";
import { runProjectAnalysis } from "../services/analysis";
import { useAsyncData } from "../hooks/useAsyncData";
import type { Project } from "../services/types";
import type {
  AnalysisResult,
  AnalysisFinding,
} from "../services/analysis";
import "./pages.css";

type ViewMode = "beginner" | "developer";

const SEVERITY_TONE: Record<
  AnalysisFinding["severity"],
  "danger" | "accent" | "neutral" | "success"
> = {
  critical: "danger",
  high: "danger",
  medium: "accent",
  low: "neutral",
  info: "success",
};

function getBeginnerExplanation(finding: AnalysisFinding) {
  const explanations: Record<string, string> = {
    PY001:
      "There is a syntax problem in this Python code. Python may not be able to understand or run this file correctly.",
    PY002:
      "This exception handler catches almost every error. Catching specific errors makes your program easier to debug.",
    PY003:
      "This function can execute dynamically supplied code. That can be dangerous if the input is not trusted.",
    PY004:
      "This function uses a list, dictionary or set as a default value. That value can be shared between function calls.",
    PY005:
      "This subprocess call uses shell=True. Untrusted input could create a command injection risk.",
  };

  return (
    explanations[finding.rule_id] ??
    finding.message
  );
}

export function CodeAnalysisPage() {
  const { data: projects, loading, error } =
    useAsyncData(listProjects);

  const [selectedProject, setSelectedProject] =
    useState("");

  const [viewMode, setViewMode] =
    useState<ViewMode>("beginner");

  const [analysisResult, setAnalysisResult] =
    useState<AnalysisResult | null>(null);

  const [analyzing, setAnalyzing] = useState(false);
  const [analysisError, setAnalysisError] =
    useState<string | null>(null);

  const files = useAsyncData(
    () =>
      selectedProject
        ? listProjectFiles(selectedProject)
        : Promise.resolve([]),
    [selectedProject],
  );

  async function handleAnalyze() {
    if (!selectedProject || !files.data?.length) {
      return;
    }

    setAnalyzing(true);
    setAnalysisError(null);
    setAnalysisResult(null);

    try {
      const result = await runProjectAnalysis(selectedProject);
      setAnalysisResult(result);
    } catch (err) {
      setAnalysisError(
        err instanceof Error
          ? err.message
          : "Analysis failed. Please try again.",
      );
    } finally {
      setAnalyzing(false);
    }
  }

  function handleProjectChange(projectId: string) {
    setSelectedProject(projectId);
    setAnalysisResult(null);
    setAnalysisError(null);
  }

  if (loading) {
    return (
      <div className="page">
        <LoadingSkeleton rows={4} />
      </div>
    );
  }

  if (error) {
    return (
      <div className="page">
        <ErrorState
          title="Projects unavailable"
          description={String(error)}
        />
      </div>
    );
  }

  return (
    <div className="page">
      <header className="page__header">
        <h1>Code Analysis</h1>
        <p className="page__subtitle">
          Find potential bugs, understand code issues and
          improve your project with BugSense AI.
        </p>
      </header>

      {!projects || projects.length === 0 ? (
        <EmptyState
          title="Create your first project"
          description="Create a project and upload your source-code files before starting an analysis."
        />
      ) : (
        <>
          <section className="page__section">
            <div className="page__section-header">
              <h2>Choose a project</h2>
              <Badge>Static analysis</Badge>
            </div>

            <div className="form">
              <label className="form__field">
                <span>Select project</span>
                <select
                  className="form__input"
                  value={selectedProject}
                  onChange={(event) =>
                    handleProjectChange(event.target.value)
                  }
                >
                  <option value="">
                    Choose a project...
                  </option>

                  {projects.map((project: Project) => (
                    <option
                      key={project.id}
                      value={project.id}
                    >
                      {project.name}
                    </option>
                  ))}
                </select>
              </label>
            </div>
          </section>

          {selectedProject && (
            <>
              <section className="page__section">
                <div className="page__section-header">
                  <h2>Source files</h2>
                  <Badge>
                    {files.data?.length ?? 0} files
                  </Badge>
                </div>

                {files.loading ? (
                  <LoadingSkeleton rows={3} />
                ) : files.error ? (
                  <ErrorState
                    title="Unable to load project files"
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
                  <EmptyState
                    title="No source files uploaded"
                    description="Upload source-code files to this project before running an analysis."
                  />
                ) : (
                  <div className="project-files-list">
                    {files.data.map((file) => (
                      <div
                        className="project-file-row"
                        key={file.file_id}
                      >
                        <div>
                          <strong>
                            {file.original_filename}
                          </strong>
                          <p className="page__subtitle">
                            {formatFileSize(file.size_bytes)}
                          </p>
                        </div>
                        <Badge tone="success">
                          Uploaded
                        </Badge>
                      </div>
                    ))}
                  </div>
                )}

                <div className="form__actions">
                  <Link
                    className="btn btn--secondary"
                    to={`/projects/${encodeURIComponent(selectedProject)}`}
                  >
                    Manage project files
                  </Link>
                </div>
              </section>

              <section className="page__section">
                <div className="page__section-header">
                  <h2>Run code analysis</h2>
                  <Badge tone="success">
                    Code is not executed
                  </Badge>
                </div>

                <p className="page__subtitle">
                  BugSense AI checks supported Python files
                  for common code-quality and security issues.
                </p>

                {analysisError && (
                  <p
                    className="form__error"
                    role="alert"
                  >
                    {analysisError}
                  </p>
                )}

                <div className="form__actions">
                  <button
                    className="btn btn--primary"
                    type="button"
                    onClick={handleAnalyze}
                    disabled={
                      !files.data?.length ||
                      files.loading ||
                      analyzing
                    }
                  >
                    {analyzing
                      ? "Analyzing project..."
                      : "Analyze project"}
                  </button>
                </div>
              </section>
            </>
          )}

          {analysisResult && (
            <section className="page__section">
              <div className="page__section-header">
                <h2>Analysis results</h2>
                <Badge tone="success">
                  Analysis completed
                </Badge>
              </div>

              <p className="page__subtitle">
                Checked {analysisResult.files_analyzed} Python
                file(s). Skipped {analysisResult.files_skipped}
                {" "}unsupported or unavailable file(s).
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
                <h2>Findings</h2>

                <div className="form__actions">
                  <button
                    className={`btn ${viewMode === "beginner" ? "btn--primary" : "btn--secondary"}`}
                    onClick={() => setViewMode("beginner")}
                  >
                    Beginner mode
                  </button>

                  <button
                    className={`btn ${viewMode === "developer" ? "btn--primary" : "btn--secondary"}`}
                    onClick={() => setViewMode("developer")}
                  >
                    Developer mode
                  </button>
                </div>
              </div>

              {analysisResult.findings.length === 0 ? (
                <EmptyState
                  title="No issues detected"
                  description="No findings were reported by the currently enabled static analysis rules. This does not guarantee that the code is bug-free."
                />
              ) : (
                <div className="project-files-list">
                  {analysisResult.findings.map(
                    (finding, index) => (
                      <article
                        className="project-file-row"
                        key={`${finding.rule_id}-${finding.filename}-${finding.line}-${index}`}
                      >
                        <div>
                          <div className="page__section-header">
                            <strong>{finding.title}</strong>
                            <Badge
                              tone={SEVERITY_TONE[finding.severity]}
                            >
                              {finding.severity}
                            </Badge>
                          </div>

                          <p className="page__subtitle">
                            {finding.filename} · Line {finding.line}
                          </p>

                          <p>
                            {viewMode === "beginner"
                              ? getBeginnerExplanation(finding)
                              : finding.message}
                          </p>

                          {viewMode === "developer" && (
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
                    ),
                  )}
                </div>
              )}
            </section>
          )}
        </>
      )}
    </div>
  );
}