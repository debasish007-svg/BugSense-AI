
import { useEffect, useState } from "react";
import { useSearchParams } from "react-router-dom";
import {
  Badge,
  DataTable,
  EmptyState,
  ErrorState,
  LoadingSkeleton,
  Modal,
  type Column,
} from "../components/ui";
import { listBugs } from "../services/bugs";
import {
  getFixPreview,
  applySuggestedFix,
  type FixPreview,
} from "../services/fixes";
import { useAsyncData } from "../hooks/useAsyncData";
import type { BugReport, BugSeverity, BugStatus } from "../services/types";
import "./pages.css";

const SEVERITY_TONE: Record<
  BugSeverity,
  "danger" | "warning" | "info" | "neutral"
> = {
  critical: "danger",
  high: "warning",
  medium: "warning",
  low: "info",
  info: "neutral",
};

const STATUS_TONE: Record<
  BugStatus,
  "accent" | "success" | "neutral" | "warning"
> = {
  open: "accent",
  in_progress: "warning",
  fixed: "success",
  ignored: "neutral",
};

export function BugReportsPage() {
  const [searchParams] = useSearchParams();
  const projectId = searchParams.get("project") ?? undefined;

  const [selectedBug, setSelectedBug] = useState<BugReport | null>(null);
  const [fixPreview, setFixPreview] = useState<FixPreview | null>(null);
  const [fixLoading, setFixLoading] = useState(false);
  const [fixError, setFixError] = useState<string | null>(null);
  const [previewAttempt, setPreviewAttempt] = useState(0);

  const [applyEnabled, setApplyEnabled] = useState(false);
  const [applyLoading, setApplyLoading] = useState(false);
  const [applyMessage, setApplyMessage] = useState<string | null>(null);
  const [applyError, setApplyError] = useState<string | null>(null);

  const [searchQuery, setSearchQuery] = useState("");
  const [severityFilter, setSeverityFilter] = useState("all");
  const [statusFilter, setStatusFilter] = useState("all");

  const {
    data: bugs,
    loading,
    error,
    reload,
  } = useAsyncData(() => listBugs(projectId), [projectId]);

  useEffect(() => {
    let cancelled = false;

    setFixPreview(null);
    setFixError(null);
    setApplyEnabled(false);
    setApplyMessage(null);
    setApplyError(null);

    if (!selectedBug) {
      setFixLoading(false);
      return;
    }

    setFixLoading(true);

    getFixPreview(selectedBug.id)
      .then((result) => {
        if (!cancelled) {
          setFixPreview(result);
        }
      })
      .catch((error: unknown) => {
        if (!cancelled) {
          setFixError(
            error instanceof Error
              ? error.message
              : "Unable to load the fix preview.",
          );
        }
      })
      .finally(() => {
        if (!cancelled) {
          setFixLoading(false);
        }
      });

    return () => {
      cancelled = true;
    };
  }, [selectedBug, previewAttempt]);

  const handleApplyFix = async () => {
    if (!selectedBug || !fixPreview || !applyEnabled) return;

    if (fixPreview.suggestion_type !== "line_replacement") {
      setApplyError(
        "Automatic apply is unavailable for this suggestion. Manual review is required.",
      );
      return;
    }

    const confirmed = window.confirm(
      "Apply this suggested fix to the uploaded source file? A backup will be created first.",
    );

    if (!confirmed) return;

    setApplyLoading(true);
    setApplyMessage(null);
    setApplyError(null);

    try {
      const result = await applySuggestedFix(selectedBug.id);

      setApplyMessage(
        `${result.message} Backup created: ${result.backup_created ? "Yes" : "No"}.`,
      );

      setApplyEnabled(false);

      // Refresh the preview to show the updated uploaded source.
      setPreviewAttempt((attempt) => attempt + 1);
      reload();
    } catch (error) {
      setApplyError(
        error instanceof Error
          ? error.message
          : "Unable to apply the suggested fix.",
      );
    } finally {
      setApplyLoading(false);
    }
  };

  const filteredBugs = (bugs ?? []).filter((bug) => {
    const query = searchQuery.trim().toLowerCase();

    const matchesSearch =
      !query ||
      bug.title.toLowerCase().includes(query) ||
      (bug.description ?? "").toLowerCase().includes(query) ||
      (bug.filePath ?? "").toLowerCase().includes(query) ||
      (bug.category ?? "").toLowerCase().includes(query);

    const matchesSeverity =
      severityFilter === "all" || bug.severity === severityFilter;

    const matchesStatus =
      statusFilter === "all" || bug.status === statusFilter;

    return matchesSearch && matchesSeverity && matchesStatus;
  });

  const clearFilters = () => {
    setSearchQuery("");
    setSeverityFilter("all");
    setStatusFilter("all");
  };

  const columns: Column<BugReport>[] = [
    { key: "title", header: "Bug" },
    {
      key: "severity",
      header: "Severity",
      render: (bug) => (
        <Badge tone={SEVERITY_TONE[bug.severity]}>
          {bug.severity}
        </Badge>
      ),
    },
    {
      key: "status",
      header: "Status",
      render: (bug) => (
        <Badge tone={STATUS_TONE[bug.status]}>
          {bug.status.replace("_", " ")}
        </Badge>
      ),
    },
    {
      key: "filePath",
      header: "File",
      render: (bug) => bug.filePath ?? "—",
    },
    {
      key: "lineNumber",
      header: "Line",
      render: (bug) => bug.lineNumber ?? "—",
    },
    {
      key: "category",
      header: "Category",
      render: (bug) => bug.category ?? "—",
    },
  ];

  return (
    <div className="page">
      <header className="page__header">
        <h1>Bug Reports</h1>
        <p className="page__subtitle">
          {projectId
            ? "Bugs detected for the selected project"
            : "All detected bugs across projects"}
        </p>
      </header>

      {loading ? (
        <LoadingSkeleton rows={5} />
      ) : error ? (
        <ErrorState
          title="Couldn't load bug reports"
          description={`Unable to load bug reports: ${error}`}
          action={
            <button className="btn btn--secondary" onClick={reload}>
              Retry
            </button>
          }
        />
      ) : !bugs || bugs.length === 0 ? (
        <EmptyState
          title="No bug reports"
          description="Bugs found by code analysis will appear here."
        />
      ) : (
        <>
          <section
            style={{
              display: "flex",
              flexWrap: "wrap",
              gap: "16px",
              alignItems: "end",
              marginBottom: "20px",
              padding: "16px",
              border: "1px solid var(--border, #30364a)",
              borderRadius: "12px",
            }}
          >
            <label className="form__field" style={{ flex: "2 1 220px" }}>
              <span>Search bugs</span>
              <input
                className="form__input"
                type="search"
                placeholder="Search title, file, description..."
                value={searchQuery}
                onChange={(event) => setSearchQuery(event.target.value)}
              />
            </label>

            <label className="form__field" style={{ flex: "1 1 150px" }}>
              <span>Severity</span>
              <select
                className="form__input"
                value={severityFilter}
                onChange={(event) => setSeverityFilter(event.target.value)}
              >
                <option value="all">All severities</option>
                <option value="critical">Critical</option>
                <option value="high">High</option>
                <option value="medium">Medium</option>
                <option value="low">Low</option>
                <option value="info">Info</option>
              </select>
            </label>

            <label className="form__field" style={{ flex: "1 1 150px" }}>
              <span>Status</span>
              <select
                className="form__input"
                value={statusFilter}
                onChange={(event) => setStatusFilter(event.target.value)}
              >
                <option value="all">All statuses</option>
                <option value="open">Open</option>
                <option value="in_progress">In progress</option>
                <option value="fixed">Fixed</option>
                <option value="ignored">Ignored</option>
              </select>
            </label>

            <button
              type="button"
              className="btn btn--secondary"
              onClick={clearFilters}
            >
              Clear filters
            </button>
          </section>

          <p className="page__subtitle" style={{ marginBottom: "12px" }}>
            Showing {filteredBugs.length} of {bugs.length} bug reports
          </p>

          {filteredBugs.length === 0 ? (
            <EmptyState
              title="No matching bugs"
              description="Try changing your search text or filters."
              action={
                <button className="btn btn--secondary" onClick={clearFilters}>
                  Clear filters
                </button>
              }
            />
          ) : (
            <>
              <DataTable
                columns={columns}
                rows={filteredBugs}
                rowKey={(bug) => bug.id}
                onRowClick={(bug) => {
                  setPreviewAttempt(0);
                  setSelectedBug(bug);
                }}
              />
              <p className="page__subtitle">
                Select a bug row to view its details.
              </p>
            </>
          )}
        </>
      )}

      <Modal
        open={selectedBug !== null}
        title="Bug Details & Safe Fix Studio"
        onClose={() => setSelectedBug(null)}
      >
        {selectedBug && (
          <div className="bug-detail">
            <h2>{selectedBug.title}</h2>

            <p>
              {selectedBug.description ||
                "No additional description available."}
            </p>

            <div className="bug-detail__meta">
              <p>
                <strong>Severity:</strong>{" "}
                <Badge tone={SEVERITY_TONE[selectedBug.severity]}>
                  {selectedBug.severity}
                </Badge>
              </p>
              <p>
                <strong>Status:</strong>{" "}
                <Badge tone={STATUS_TONE[selectedBug.status]}>
                  {selectedBug.status.replace("_", " ")}
                </Badge>
              </p>
              <p>
                <strong>File:</strong> {selectedBug.filePath ?? "Not available"}
              </p>
              <p>
                <strong>Line:</strong>{" "}
                {selectedBug.lineNumber ?? "Not available"}
              </p>
              <p>
                <strong>Category:</strong>{" "}
                {selectedBug.category ?? "Not available"}
              </p>
              <p>
                <strong>Project ID:</strong> {selectedBug.projectId}
              </p>
              <p>
                <strong>Detected:</strong>{" "}
                {new Date(selectedBug.createdAt).toLocaleString()}
              </p>
            </div>

            <div className="bug-detail__explanation">
              <h3>What does this mean?</h3>
              <p>
                This issue was detected by BugSense AI static code analysis.
                Review the indicated file and line before making changes.
              </p>
            </div>

            <div className="bug-detail__explanation">
              <h3>Safe Fix Studio</h3>
              <p>
                Review the original source code and suggested improvement.
                Applying a supported fix changes the uploaded source file,
                not the original file on your computer.
              </p>

              {fixLoading && <p>Loading safe fix preview...</p>}

              {fixError && (
                <div>
                  <p>
                    <strong>Preview unavailable:</strong> {fixError}
                  </p>
                  <button
                    className="btn btn--secondary"
                    onClick={() => setPreviewAttempt((attempt) => attempt + 1)}
                  >
                    Retry Preview
                  </button>
                </div>
              )}

              {fixPreview && (
                <>
                  <p>
                    <strong>Rule:</strong> {fixPreview.rule_id}
                  </p>
                  <p>
                    <strong>Source:</strong> Static analysis rule
                  </p>

                  <p><strong>Original code:</strong></p>
                  <pre
                    style={{
                      overflowX: "auto",
                      padding: "12px",
                      borderRadius: "8px",
                      background: "var(--surface-secondary, #171923)",
                      whiteSpace: "pre",
                    }}
                  >
                    <code>{fixPreview.original_snippet}</code>
                  </pre>

                  <p><strong>Suggested improvement:</strong></p>

                  {fixPreview.suggested_code ? (
                    <pre
                      style={{
                        overflowX: "auto",
                        padding: "12px",
                        borderRadius: "8px",
                        background: "var(--surface-secondary, #171923)",
                        whiteSpace: "pre",
                      }}
                    >
                      <code>{fixPreview.suggested_code}</code>
                    </pre>
                  ) : (
                    <p>No code example is available. Manual review is required.</p>
                  )}

                  <p>
                    <strong>Suggestion type:</strong>{" "}
                    {fixPreview.suggestion_type.replace("_", " ")}
                  </p>
                  <p>
                    <strong>Explanation:</strong> {fixPreview.explanation}
                  </p>

                  <div
                    style={{
                      marginTop: "18px",
                      padding: "16px",
                      border: "1px solid var(--border, #30364a)",
                      borderRadius: "12px",
                    }}
                  >
                    <h3>Apply Suggested Fix</h3>
                    <p>
                      Turn ON to enable applying a supported suggestion after
                      confirmation.
                    </p>

                    <label
                      style={{
                        display: "flex",
                        alignItems: "center",
                        gap: "12px",
                        margin: "14px 0",
                        cursor: "pointer",
                      }}
                    >
                      <input
                        type="checkbox"
                        checked={applyEnabled}
                        disabled={applyLoading}
                        onChange={(event) => {
                          setApplyEnabled(event.target.checked);
                          setApplyMessage(null);
                          setApplyError(null);
                        }}
                        style={{
                          width: "20px",
                          height: "20px",
                          accentColor: "var(--accent, #7c6cff)",
                        }}
                      />
                      <strong>
                        {applyEnabled ? "ON — Apply enabled" : "OFF — Preview only"}
                      </strong>
                    </label>

                    {fixPreview.suggestion_type !== "line_replacement" && (
                      <p>
                        <Badge tone="warning">Manual Review Required</Badge>
                        {" "}This suggestion cannot currently be applied automatically.
                      </p>
                    )}

                    <button
                      type="button"
                      className="btn btn--primary"
                      disabled={
                        !applyEnabled ||
                        applyLoading ||
                        fixPreview.suggestion_type !== "line_replacement"
                      }
                      onClick={handleApplyFix}
                    >
                      {applyLoading ? "Applying..." : "Apply Suggested Fix"}
                    </button>

                    {applyMessage && (
                      <p role="status" style={{ marginTop: "12px" }}>
                        <Badge tone="success">Success</Badge>
                        {" "}{applyMessage}
                      </p>
                    )}

                    {applyError && (
                      <p role="alert" style={{ marginTop: "12px" }}>
                        <Badge tone="danger">Error</Badge>
                        {" "}{applyError}
                      </p>
                    )}

                    <p className="page__subtitle" style={{ marginTop: "12px" }}>
                      A backup is created before applying a supported fix.
                      Review the updated file and run analysis again.
                    </p>
                  </div>
                </>
              )}
            </div>
          </div>
        )}
      </Modal>
    </div>
  );
}
