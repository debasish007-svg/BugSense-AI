
import {
  Badge,
  DataTable,
  EmptyState,
  ErrorState,
  LoadingSkeleton,
  type Column,
} from "../components/ui";
import { listAnalyses } from "../services/analysis";
import { useAsyncData } from "../hooks/useAsyncData";
import type { AnalysisRun, AnalysisStatus } from "../services/types";
import "./pages.css";

const STATUS_TONE: Record<
  AnalysisStatus,
  "success" | "danger" | "accent" | "neutral"
> = {
  completed: "success",
  failed: "danger",
  running: "accent",
  pending: "neutral",
};

function formatDuration(ms?: number) {
  if (ms === undefined || ms === null) return "—";
  if (ms < 1000) return `${ms} ms`;
  return `${(ms / 1000).toFixed(1)} s`;
}

function formatDate(value?: string) {
  if (!value) return "—";

  const date = new Date(value);

  if (Number.isNaN(date.getTime())) return "—";

  return date.toLocaleString();
}

function SummaryCard({
  label,
  value,
  description,
}: {
  label: string;
  value: number | string;
  description: string;
}) {
  return (
    <section
      style={{
        background: "var(--color-card, #192239)",
        border: "1px solid var(--color-border, #30364D)",
        borderRadius: "12px",
        padding: "20px",
        minWidth: 0,
      }}
    >
      <p
        style={{
          fontSize: "12px",
          textTransform: "uppercase",
          letterSpacing: "0.06em",
          color: "var(--color-text-muted, #91A0B8)",
          margin: "0 0 12px",
        }}
      >
        {label}
      </p>

      <strong
        style={{
          fontSize: "30px",
          lineHeight: 1.2,
          display: "block",
        }}
      >
        {value}
      </strong>

      <p
        style={{
          color: "var(--color-text-muted, #91A0B8)",
          fontSize: "13px",
          margin: "8px 0 0",
        }}
      >
        {description}
      </p>
    </section>
  );
}

export function AnalysisHistoryPage() {
  const {
    data: analyses,
    loading,
    error,
    reload,
  } = useAsyncData(listAnalyses);

  const runs = analyses ?? [];

  const completedRuns = runs.filter(
    (analysis) => analysis.status === "completed",
  ).length;

  const failedRuns = runs.filter(
    (analysis) => analysis.status === "failed",
  ).length;

  const runningRuns = runs.filter(
    (analysis) =>
      analysis.status === "running" ||
      analysis.status === "pending",
  ).length;

  const totalFiles = runs.reduce(
    (total, analysis) => total + (analysis.filesAnalyzed ?? 0),
    0,
  );

  const totalBugs = runs.reduce(
    (total, analysis) => total + (analysis.bugsFound ?? 0),
    0,
  );

  const columns: Column<AnalysisRun>[] = [
    {
      key: "projectName",
      header: "Project",
      render: (analysis) =>
        analysis.projectName ?? analysis.projectId,
    },
    {
      key: "status",
      header: "Status",
      render: (analysis) => (
        <Badge tone={STATUS_TONE[analysis.status]}>
          {analysis.status}
        </Badge>
      ),
    },
    {
      key: "filesAnalyzed",
      header: "Files analyzed",
      render: (analysis) => analysis.filesAnalyzed,
    },
    {
      key: "bugsFound",
      header: "Bugs found",
      render: (analysis) => (
        <strong>{analysis.bugsFound}</strong>
      ),
    },
    {
      key: "durationMs",
      header: "Duration",
      render: (analysis) => formatDuration(analysis.durationMs),
    },
    {
      key: "startedAt",
      header: "Started",
      render: (analysis) => formatDate(analysis.startedAt),
    },
    {
      key: "finishedAt",
      header: "Finished",
      render: (analysis) => formatDate(analysis.finishedAt),
    },
  ];

  return (
    <div className="page">
      <header className="page__header">
        <h1>Analysis History</h1>
        <p className="page__subtitle">
          Track past and in-progress code analysis runs across your projects.
        </p>
      </header>

      {loading ? (
        <LoadingSkeleton rows={5} />
      ) : error ? (
        <ErrorState
          title="Couldn't load analysis history"
          description={`Something went wrong while loading analysis history: ${error}`}
          action={
            <button
              className="btn btn--secondary"
              onClick={reload}
            >
              Retry
            </button>
          }
        />
      ) : (
        <>
          <div
            style={{
              display: "grid",
              gridTemplateColumns:
                "repeat(auto-fit, minmax(180px, 1fr))",
              gap: "16px",
              marginBottom: "28px",
            }}
          >
            <SummaryCard
              label="Total runs"
              value={runs.length}
              description="Recorded analysis runs"
            />

            <SummaryCard
              label="Completed"
              value={completedRuns}
              description="Successfully completed"
            />

            <SummaryCard
              label="Files analyzed"
              value={totalFiles}
              description="Across recorded runs"
            />

            <SummaryCard
              label="Bugs found"
              value={totalBugs}
              description="Across recorded runs"
            />
          </div>

          <section
            style={{
              display: "flex",
              flexWrap: "wrap",
              alignItems: "center",
              gap: "12px",
              marginBottom: "20px",
            }}
          >
            <strong>Run status:</strong>

            <Badge tone="success">
              Completed: {completedRuns}
            </Badge>

            <Badge tone="danger">
              Failed: {failedRuns}
            </Badge>

            <Badge tone="accent">
              In progress: {runningRuns}
            </Badge>
          </section>

          <div className="page__header">
            <h2>All analysis runs</h2>
            <p className="page__subtitle">
              Detailed history of code analysis activity.
            </p>
          </div>

          {runs.length === 0 ? (
            <EmptyState
              title="No analysis runs yet"
              description="Run an analysis on one of your projects. Its results will appear here."
            />
          ) : (
            <DataTable
              columns={columns}
              rows={runs}
              rowKey={(analysis) => analysis.id}
            />
          )}
        </>
      )}
    </div>
  );
}
