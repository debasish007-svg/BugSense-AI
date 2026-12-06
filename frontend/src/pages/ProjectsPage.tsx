
import { useEffect, useState } from "react";
import type { FormEvent } from "react";
import { useNavigate } from "react-router-dom";
import {
  Badge,
  DataTable,
  EmptyState,
  ErrorState,
  LoadingSkeleton,
  Modal,
  type Column,
} from "../components/ui";
import { createProject, listProjects } from "../services/projects";
import { useAsyncData } from "../hooks/useAsyncData";
import type { Project } from "../services/types";
import "./pages.css";

const API_BASE_URL =
  import.meta.env.VITE_API_BASE_URL || "http://127.0.0.1:8000";

interface ProjectHealth {
  project_id: string;
  health_score: number | null;
  health_status: string;
  risk_level: string;
  bugs_found: number;
  files_analyzed: number;
}

const STATUS_TONE: Record<
  Project["status"],
  "accent" | "success" | "neutral"
> = {
  created: "neutral",
  active: "success",
  analyzing: "accent",
  archived: "neutral",
};

function formatDate(iso?: string) {
  if (!iso) return "—";

  const date = new Date(iso);

  if (Number.isNaN(date.getTime())) return "—";

  return date.toLocaleDateString();
}

function getRiskTone(
  risk?: string,
): "danger" | "warning" | "success" | "neutral" {
  if (risk === "critical" || risk === "high") return "danger";
  if (risk === "medium") return "warning";
  if (risk === "low") return "success";
  return "neutral";
}

function getHealthBarColor(risk?: string) {
  if (risk === "critical" || risk === "high") return "#E58A45";
  if (risk === "medium") return "#D6B34C";
  if (risk === "low") return "#4DAD83";
  return "var(--color-text-muted, #888888)";
}

export function ProjectsPage() {
  const navigate = useNavigate();

  const {
    data: projects,
    loading,
    error,
    reload,
  } = useAsyncData(listProjects);

  const [modalOpen, setModalOpen] = useState(false);

  const [healthByProject, setHealthByProject] = useState<
    Record<string, ProjectHealth | null>
  >({});

  const [healthLoading, setHealthLoading] = useState(false);

  // Load health information for every project.
  useEffect(() => {
    let cancelled = false;

    async function loadAllProjectHealth() {
      if (!projects || projects.length === 0) {
        setHealthByProject({});
        setHealthLoading(false);
        return;
      }

      setHealthLoading(true);

      const results = await Promise.all(
        projects.map(async (project) => {
          try {
            const response = await fetch(
              `${API_BASE_URL}/api/health/projects/${encodeURIComponent(project.id)}`,
            );

            if (!response.ok) {
              return [project.id, null] as const;
            }

            const health = (await response.json()) as ProjectHealth;

            return [project.id, health] as const;
          } catch {
            return [project.id, null] as const;
          }
        }),
      );

      if (!cancelled) {
        setHealthByProject(Object.fromEntries(results));
        setHealthLoading(false);
      }
    }

    loadAllProjectHealth();

    return () => {
      cancelled = true;
    };
  }, [projects]);

  const columns: Column<Project>[] = [
    {
      key: "name",
      header: "Name",
    },
    {
      key: "language",
      header: "Language",
      render: (project) => project.language ?? "—",
    },
    {
      key: "fileCount",
      header: "Files",
      render: (project) => project.fileCount ?? 0,
    },
    {
      key: "bugCount",
      header: "Bugs",
      render: (project) => project.bugCount ?? 0,
    },
    {
      key: "id",
      header: "Health Score",
      render: (project) => {
        const health = healthByProject[project.id];

        if (healthLoading && health === undefined) {
          return <span className="page__subtitle">Loading...</span>;
        }

        if (!health || health.health_score === null) {
          return (
            <span className="page__subtitle">
              Not analyzed
            </span>
          );
        }

        const score = Math.max(
          0,
          Math.min(100, health.health_score),
        );

        return (
          <div
            style={{
              minWidth: "110px",
              display: "flex",
              flexDirection: "column",
              gap: "6px",
            }}
          >
            <strong>{score}/100</strong>

            <div
              role="progressbar"
              aria-label={`Project health score: ${score} out of 100`}
              aria-valuenow={score}
              aria-valuemin={0}
              aria-valuemax={100}
              style={{
                width: "100%",
                height: "7px",
                borderRadius: "20px",
                overflow: "hidden",
                background: "var(--color-border, #30364D)",
              }}
            >
              <div
                style={{
                  width: `${score}%`,
                  height: "100%",
                  borderRadius: "20px",
                  background: getHealthBarColor(health.risk_level),
                  transition: "width 0.3s ease",
                }}
              />
            </div>

            <Badge tone={getRiskTone(health.risk_level)}>
              {health.risk_level} risk
            </Badge>
          </div>
        );
      },
    },
    {
      key: "status",
      header: "Status",
      render: (project) => (
        <Badge tone={STATUS_TONE[project.status]}>
          {project.status}
        </Badge>
      ),
    },
    {
      key: "lastAnalyzedAt",
      header: "Last analyzed",
      render: (project) => formatDate(project.lastAnalyzedAt),
    },
    {
      key: "createdAt",
      header: "Created",
      render: (project) => formatDate(project.createdAt),
    },
  ];

  return (
    <div className="page">
      <header className="page__header page__header--row">
        <div>
          <h1>Projects</h1>
          <p className="page__subtitle">
            Manage the codebases BugSense AI analyzes
          </p>
        </div>

        <button
          className="btn btn--primary"
          onClick={() => setModalOpen(true)}
        >
          New Project
        </button>
      </header>

      {loading ? (
        <LoadingSkeleton rows={4} />
      ) : error ? (
        <ErrorState
          title="Couldn't load projects"
          description={`Something went wrong while loading your projects: ${error}`}
          action={
            <button
              className="btn btn--secondary"
              onClick={reload}
            >
              Retry
            </button>
          }
        />
      ) : !projects || projects.length === 0 ? (
        <EmptyState
          title="No projects yet"
          description="Create your first project to start organizing and analyzing your code."
          action={
            <button
              className="btn btn--primary"
              onClick={() => setModalOpen(true)}
            >
              Create your first project
            </button>
          }
        />
      ) : (
        <DataTable
          columns={columns}
          rows={projects}
          rowKey={(project) => project.id}
          onRowClick={(project) =>
            navigate(`/projects/${project.id}`)
          }
        />
      )}

      <CreateProjectModal
        open={modalOpen}
        onClose={() => setModalOpen(false)}
        onCreated={() => {
          setModalOpen(false);
          reload();
        }}
      />
    </div>
  );
}

function CreateProjectModal({
  open,
  onClose,
  onCreated,
}: {
  open: boolean;
  onClose: () => void;
  onCreated: () => void;
}) {
  const [name, setName] = useState("");
  const [submitting, setSubmitting] = useState(false);
  const [submitError, setSubmitError] = useState<string | null>(null);

  const handleSubmit = async (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();

    const cleanName = name.trim();

    if (!cleanName) {
      setSubmitError("Please enter a project name.");
      return;
    }

    setSubmitting(true);
    setSubmitError(null);

    try {
      await createProject({
        name: cleanName,
      });

      setName("");
      onCreated();
    } catch (error) {
      setSubmitError(
        `Project creation failed: ${
          error instanceof Error ? error.message : "Unknown error"
        }`,
      );
    } finally {
      setSubmitting(false);
    }
  };

  const handleClose = () => {
    if (submitting) return;

    setName("");
    setSubmitError(null);
    onClose();
  };

  return (
    <Modal
      open={open}
      title="Create a new project"
      onClose={handleClose}
    >
      <form className="form" onSubmit={handleSubmit}>
        <label className="form__field">
          <span>Project name</span>

          <input
            className="form__input"
            value={name}
            onChange={(event) => setName(event.target.value)}
            required
            maxLength={100}
            placeholder="e.g. payments-service"
            autoFocus
          />
        </label>

        <p className="page__subtitle">
          You can upload your source-code files after creating the project.
        </p>

        {submitError && (
          <p className="form__error" role="alert">
            {submitError}
          </p>
        )}

        <div className="form__actions">
          <button
            type="button"
            className="btn btn--secondary"
            onClick={handleClose}
            disabled={submitting}
          >
            Cancel
          </button>

          <button
            type="submit"
            className="btn btn--primary"
            disabled={submitting || !name.trim()}
          >
            {submitting ? "Creating..." : "Create project"}
          </button>
        </div>
      </form>
    </Modal>
  );
}
