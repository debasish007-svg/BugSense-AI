
import { useMemo } from "react";
import { useNavigate } from "react-router-dom";
import {
  StatCard,
  EmptyState,
  LoadingSkeleton,
  ErrorState,
} from "../components/ui";
import {
  getDashboardStats,
  getRecentActivity,
} from "../services/dashboard";
import {
  getAnalysisInsights,
  getAnalysisTrends,
} from "../services/insights";
import { useAsyncData } from "../hooks/useAsyncData";
import type { RecentActivityItem } from "../services/types";
import "./pages.css";

function formatTimestamp(iso: string) {
  const date = new Date(iso);

  if (Number.isNaN(date.getTime())) {
    return "Time unavailable";
  }

  return date.toLocaleString();
}

function formatDate(value: string) {
  const date = new Date(value);

  if (Number.isNaN(date.getTime())) {
    return value;
  }

  return date.toLocaleDateString(undefined, {
    month: "short",
    day: "numeric",
    year: "numeric",
  });
}

function ActivityFeed({ items }: { items: RecentActivityItem[] }) {
  if (items.length === 0) {
    return (
      <EmptyState
        title="No recent activity"
        description="Analysis runs, bug detections, and project changes will appear here."
      />
    );
  }

  return (
    <ul className="activity-feed">
      {items.map((item) => (
        <li key={item.id} className="activity-feed__item">
          <span
            className={`activity-feed__dot activity-feed__dot--${item.type}`}
          />
          <div className="activity-feed__content">
            <p>{item.message}</p>
            <time>{formatTimestamp(item.timestamp)}</time>
          </div>
        </li>
      ))}
    </ul>
  );
}

export function DashboardPage() {
  const navigate = useNavigate();

  const stats = useAsyncData(getDashboardStats);
  const activity = useAsyncData(getRecentActivity);
  const insights = useAsyncData(getAnalysisInsights);
  const trends = useAsyncData(getAnalysisTrends);

  const statValues = useMemo(() => {
    if (!stats.data) return null;

    return [
      {
        label: "Total Projects",
        value: stats.data.totalProjects,
        hint: "Across all workspaces",
      },
      {
        label: "Files Analyzed",
        value: stats.data.filesAnalyzed,
        hint: "Lifetime total",
      },
      {
        label: "Bugs Detected",
        value: stats.data.bugsDetected,
        hint: "Across all projects",
      },
      {
        label: "Critical Issues",
        value: stats.data.criticalIssues,
        hint: "Require immediate attention",
      },
    ];
  }, [stats.data]);

  const severityItems = useMemo(() => {
    if (!insights.data) return [];

    const breakdown = insights.data.severity_breakdown;

    return [
      { label: "Critical", value: breakdown.critical },
      { label: "High", value: breakdown.high },
      { label: "Medium", value: breakdown.medium },
      { label: "Low", value: breakdown.low },
    ];
  }, [insights.data]);

  const maxTrendValue = useMemo(() => {
    if (!trends.data?.length) return 1;

    return Math.max(
      1,
      ...trends.data.map((item) => item.bugs_detected),
    );
  }, [trends.data]);

  return (
    <div className="page">
      <header className="page__header">
        <h1>Dashboard</h1>
        <p className="page__subtitle">
          Overview of your BugSense AI workspace
        </p>
      </header>

      {/* Existing dashboard statistics */}
      {stats.loading ? (
        <LoadingSkeleton rows={2} />
      ) : stats.error ? (
        <ErrorState
          title="Dashboard statistics unavailable"
          description={`Unable to load statistics: ${stats.error}`}
          action={
            <button
              className="btn btn--secondary"
              onClick={stats.reload}
            >
              Retry
            </button>
          }
        />
      ) : statValues ? (
        <section className="stat-grid">
          {statValues.map((item) => (
            <StatCard
              key={item.label}
              label={item.label}
              value={item.value}
              hint={item.hint}
            />
          ))}
        </section>
      ) : null}

      {/* Analysis insights */}
      <section className="page__section">
        <div className="page__section-header">
          <h2>Analysis Insights</h2>
        </div>

        {insights.loading ? (
          <LoadingSkeleton rows={2} />
        ) : insights.error ? (
          <ErrorState
            title="Analysis insights unavailable"
            description={`Unable to load insights: ${insights.error}`}
            action={
              <button
                className="btn btn--secondary"
                onClick={insights.reload}
              >
                Retry
              </button>
            }
          />
        ) : insights.data ? (
          <>
            <div className="stat-grid">
              <StatCard
                label="Total Analyses"
                value={insights.data.summary.total_analyses}
                hint="Analysis runs completed"
              />
              <StatCard
                label="Projects Analyzed"
                value={insights.data.summary.projects_analyzed}
                hint="Projects with analysis history"
              />
              <StatCard
                label="Historical Bugs"
                value={insights.data.summary.historical_bugs_detected}
                hint="Across all analysis runs"
              />
              <StatCard
                label="Current Findings"
                value={insights.data.current_findings_count}
                hint="From latest project analyses"
              />
            </div>

            <div className="page__section">
              <h2>Severity Breakdown</h2>

              {severityItems.map((item) => {
                const total =
                  insights.data!.current_findings_count;

                const percentage =
                  total > 0
                    ? Math.min(100, (item.value / total) * 100)
                    : 0;

                return (
                  <div
                    key={item.label}
                    style={{ marginBottom: "16px" }}
                  >
                    <div
                      style={{
                        display: "flex",
                        justifyContent: "space-between",
                        marginBottom: "6px",
                      }}
                    >
                      <span>{item.label}</span>
                      <strong>{item.value}</strong>
                    </div>

                    <div
                      style={{
                        height: "8px",
                        background: "var(--surface-secondary, #e5e7eb)",
                        borderRadius: "8px",
                        overflow: "hidden",
                      }}
                    >
                      <div
                        style={{
                          width: `${percentage}%`,
                          height: "100%",
                          background: "#64748b",
                          borderRadius: "8px",
                        }}
                      />
                    </div>
                  </div>
                );
              })}
            </div>
          </>
        ) : null}
      </section>

      {/* Analysis trends chart */}
      <section className="page__section">
        <div className="page__section-header">
          <h2>Analysis Trends</h2>
        </div>

        {trends.loading ? (
          <LoadingSkeleton rows={3} />
        ) : trends.error ? (
          <ErrorState
            title="Analysis trends unavailable"
            description={`Unable to load trends: ${trends.error}`}
            action={
              <button
                className="btn btn--secondary"
                onClick={trends.reload}
              >
                Retry
              </button>
            }
          />
        ) : !trends.data?.length ? (
          <EmptyState
            title="No analysis trends yet"
            description="Run project analyses to start building your trends."
          />
        ) : (
          <div className="trend-chart">
            <div className="trend-chart__legend">
              <span className="trend-chart__legend-item">
                <span className="trend-chart__legend-dot" />
                Bugs detected
              </span>
              <span>Bar length represents bug count</span>
            </div>

            {trends.data.map((item) => (
              <div
                key={item.date}
                className="trend-chart__item"
              >
                <div className="trend-chart__header">
                  <span className="trend-chart__date">
                    {formatDate(item.date)}
                  </span>

                  <span className="trend-chart__summary">
                    {item.analyses_count} analyses ·{" "}
                    {item.files_analyzed} files ·{" "}
                    {item.bugs_detected} bugs
                  </span>
                </div>

                <div className="trend-chart__track">
                  <div
                    className="trend-chart__bar"
                    style={{
                      width: `${
                        (item.bugs_detected / maxTrendValue) * 100
                      }%`,
                    }}
                  />
                </div>
              </div>
            ))}
          </div>
        )}
      </section>

      {/* Existing recent activity */}
      <section className="page__section">
        <div className="page__section-header">
          <h2>Recent analysis activity</h2>

          <button
            className="btn btn--ghost"
            onClick={() => navigate("/history")}
          >
            View all
          </button>
        </div>

        {activity.loading ? (
          <LoadingSkeleton rows={3} />
        ) : activity.error ? (
          <ErrorState
            title="Activity unavailable"
            description={`Unable to load recent activity: ${activity.error}`}
            action={
              <button
                className="btn btn--secondary"
                onClick={activity.reload}
              >
                Retry
              </button>
            }
          />
        ) : (
          <ActivityFeed items={activity.data ?? []} />
        )}
      </section>
    </div>
  );
}
