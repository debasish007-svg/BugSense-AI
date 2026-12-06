import { useEffect, useState } from "react";
import { Badge } from "../components/ui";
import { checkBackendHealth, type HealthResponse } from "../services/api";
import { API_BASE_URL } from "../services/api";
import "./pages.css";

export function SettingsPage() {
  const [health, setHealth] = useState<HealthResponse | null>(null);
  const [healthError, setHealthError] = useState<string | null>(null);
  const [checking, setChecking] = useState(false);

  const checkHealth = () => {
    setChecking(true);
    checkBackendHealth()
      .then((h) => {
        setHealth(h);
        setHealthError(null);
      })
      .catch((err: Error) => {
        setHealth(null);
        setHealthError(err.message);
      })
      .finally(() => setChecking(false));
  };

  useEffect(() => {
    queueMicrotask(checkHealth);
  }, []);

  return (
    <div className="page">
      <header className="page__header">
        <h1>Settings</h1>
        <p className="page__subtitle">Application configuration and backend connection</p>
      </header>

      <section className="page__section">
        <h2>Backend connection</h2>
        <div className="settings-card">
          <div className="settings-card__row">
            <div>
              <p className="settings-card__label">API base URL</p>
              <code className="settings-card__value">{API_BASE_URL}</code>
            </div>
            <Badge tone={health ? "success" : healthError ? "danger" : "neutral"}>
              {checking ? "checking…" : health ? "healthy" : healthError ? "unreachable" : "unknown"}
            </Badge>
          </div>
          <div className="settings-card__row">
            <div>
              <p className="settings-card__label">Health endpoint</p>
              <code className="settings-card__value">{API_BASE_URL}/api/health</code>
            </div>
          </div>
          {health && (
            <dl className="detail-grid">
              <div><dt>Status</dt><dd>{health.status}</dd></div>
              <div><dt>Application</dt><dd>{health.application}</dd></div>
              <div><dt>Version</dt><dd>{health.version}</dd></div>
            </dl>
          )}
          {healthError && <p className="form__error">{healthError}</p>}
          <div className="form__actions">
            <button className="btn btn--secondary" onClick={checkHealth} disabled={checking}>
              {checking ? "Checking…" : "Re-check connection"}
            </button>
          </div>
        </div>
      </section>

      <section className="page__section">
        <h2>About</h2>
        <div className="settings-card">
          <dl className="detail-grid">
            <div><dt>Product</dt><dd>BugSense AI</dd></div>
            <div><dt>Phase</dt><dd>2 — Dashboard UI</dd></div>
            <div><dt>Frontend</dt><dd>React 19 · TypeScript · Vite</dd></div>
            <div><dt>Backend</dt><dd>FastAPI (Python)</dd></div>
          </dl>
          <p className="settings-card__note">
            Planned backend endpoints (projects, analyses, bugs, dashboard stats) are not yet
            implemented — pages show honest empty/error states until they exist.
          </p>
        </div>
      </section>
    </div>
  );
}
