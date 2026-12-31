import { useCallback, useEffect, useMemo, useState, type FormEvent } from "react";
import { Link } from "react-router-dom";
import {
  addObservationLog,
  deleteObservation,
  fetchObservations,
  updateObservation,
  type ObservationProject,
  type ObservationStatus,
} from "../api/observations";
import { daysUntilDate, formatDisplayDate } from "../lib/wateringSchedule";

type Filter = "active" | "resolved" | "all";

const SEVERITY_LABEL: Record<ObservationProject["severity"], string> = {
  low: "Low",
  medium: "Moderate",
  high: "High",
};

function checkStatus(nextCheckDate: string): string {
  const days = daysUntilDate(nextCheckDate);
  if (days < 0) return `Check ${Math.abs(days)}d overdue`;
  if (days === 0) return "Check today";
  if (days === 1) return "Check tomorrow";
  return `Next check ${formatDisplayDate(nextCheckDate)}`;
}

function formatLogTime(iso: string): string {
  const date = new Date(iso);
  if (Number.isNaN(date.getTime())) return iso;
  return date.toLocaleString("en-US", {
    month: "short",
    day: "numeric",
    year: "numeric",
    hour: "numeric",
    minute: "2-digit",
  });
}

function ObservationsPage() {
  const [projects, setProjects] = useState<ObservationProject[]>([]);
  const [filter, setFilter] = useState<Filter>("active");
  const [loadError, setLoadError] = useState<string | null>(null);
  const [noteDrafts, setNoteDrafts] = useState<Record<number, string>>({});
  const [imageDrafts, setImageDrafts] = useState<Record<number, string>>({});
  const [cardError, setCardError] = useState<Record<number, string>>({});
  const [busyId, setBusyId] = useState<number | null>(null);

  const refresh = useCallback(async () => {
    try {
      setProjects(await fetchObservations());
      setLoadError(null);
    } catch (error) {
      console.error("Error loading observations:", error);
      setLoadError("Could not load observations. Check that the API is running.");
    }
  }, []);

  useEffect(() => {
    void refresh();
  }, [refresh]);

  const visible = useMemo(
    () =>
      projects.filter((project) => (filter === "all" ? true : project.status === filter)),
    [projects, filter],
  );

  async function runCardAction(projectId: number, action: () => Promise<void>) {
    setBusyId(projectId);
    setCardError((current) => ({ ...current, [projectId]: "" }));
    try {
      await action();
      await refresh();
    } catch (error) {
      console.error(error);
      const message =
        error instanceof Error && error.message.trim()
          ? error.message
          : "Could not update this observation.";
      setCardError((current) => ({ ...current, [projectId]: message }));
    } finally {
      setBusyId(null);
    }
  }

  function handleAddLog(event: FormEvent<HTMLFormElement>, projectId: number) {
    event.preventDefault();
    const note = (noteDrafts[projectId] ?? "").trim();
    if (!note) {
      setCardError((current) => ({ ...current, [projectId]: "Write a note before saving." }));
      return;
    }
    const imageUrl = (imageDrafts[projectId] ?? "").trim();
    void runCardAction(projectId, async () => {
      await addObservationLog(projectId, {
        note,
        image_url: imageUrl === "" ? null : imageUrl,
      });
      setNoteDrafts((current) => ({ ...current, [projectId]: "" }));
      setImageDrafts((current) => ({ ...current, [projectId]: "" }));
    });
  }

  function handleStatus(project: ObservationProject, status: ObservationStatus) {
    void runCardAction(project.id, async () => {
      await updateObservation(project.id, { status });
    });
  }

  function handleDelete(project: ObservationProject) {
    if (!window.confirm(`Delete observation "${project.title}"? This cannot be undone.`)) {
      return;
    }
    void runCardAction(project.id, async () => {
      await deleteObservation(project.id);
    });
  }

  return (
    <main className="my-plants-page">
      <p className="my-plants-back">
        <Link to="/">← Dashboard</Link>
      </p>

      <header className="my-plants-header">
        <div>
          <h1 className="my-plants-title">Observations</h1>
          <p className="my-plants-date">
            Track a health issue, add follow-up notes, and mark it resolved.
          </p>
        </div>
      </header>

      <div className="obs-filters" role="tablist" aria-label="Observation status">
        {(
          [
            ["active", "Active"],
            ["resolved", "Resolved"],
            ["all", "All"],
          ] as const
        ).map(([value, label]) => (
          <button
            key={value}
            type="button"
            className={filter === value ? "obs-filter obs-filter--on" : "obs-filter"}
            onClick={() => setFilter(value)}
          >
            {label}
          </button>
        ))}
      </div>

      {loadError ? (
        <p className="modal-form-error" role="alert">
          {loadError}
        </p>
      ) : null}

      {visible.length === 0 && !loadError ? (
        <p className="dash-upcoming-empty obs-empty">
          {filter === "resolved"
            ? "No resolved observations yet."
            : "No observations here yet. Use Report Issue on a plant to start one."}{" "}
          <Link to="/plants">Go to My Plants</Link>
        </p>
      ) : null}

      <div className="obs-list">
        {visible.map((project) => {
          const busy = busyId === project.id;
          const error = cardError[project.id];
          return (
            <article className="obs-card" key={project.id}>
              <div className="obs-card-top">
                <div>
                  <h2 className="obs-card-title">{project.title}</h2>
                  <p className="obs-card-plant">
                    {project.plant_nickname}
                    <span> · {project.plant_scientific_name}</span>
                  </p>
                </div>
                <div className="obs-card-badges">
                  <span className={`severity severity--${project.severity}`}>
                    {SEVERITY_LABEL[project.severity]}
                  </span>
                  <span className={`obs-status obs-status--${project.status}`}>
                    {project.status === "active" ? "Active" : "Resolved"}
                  </span>
                </div>
              </div>

              {project.description ? <p className="description">{project.description}</p> : null}

              <p className="obs-meta">
                Started {formatDisplayDate(project.start_date)} · {checkStatus(project.next_check_date)}
                {project.logs.length > 0
                  ? ` · ${project.logs.length} ${project.logs.length === 1 ? "note" : "notes"}`
                  : ""}
              </p>

              {project.logs.length > 0 ? (
                <ul className="obs-log-list">
                  {project.logs.map((log) => (
                    <li key={log.id}>
                      <p className="obs-log-note">{log.note}</p>
                      <p className="obs-log-time">{formatLogTime(log.created_at)}</p>
                      {log.image_url?.startsWith("https://") ? (
                        <img
                          className="obs-log-image"
                          src={log.image_url}
                          alt=""
                          onError={(event) => {
                            event.currentTarget.style.display = "none";
                          }}
                        />
                      ) : null}
                    </li>
                  ))}
                </ul>
              ) : (
                <p className="obs-log-empty">No follow-up notes yet.</p>
              )}

              {error ? (
                <p className="modal-form-error" role="alert">
                  {error}
                </p>
              ) : null}

              <form className="obs-log-form" onSubmit={(event) => handleAddLog(event, project.id)}>
                <label>
                  Follow-up note
                  <textarea
                    value={noteDrafts[project.id] ?? ""}
                    placeholder="What changed since the last check?"
                    onChange={(event) =>
                      setNoteDrafts((current) => ({
                        ...current,
                        [project.id]: event.target.value,
                      }))
                    }
                  />
                </label>
                <label>
                  Image URL (optional, https)
                  <input
                    type="url"
                    inputMode="url"
                    placeholder="https://"
                    value={imageDrafts[project.id] ?? ""}
                    onChange={(event) =>
                      setImageDrafts((current) => ({
                        ...current,
                        [project.id]: event.target.value,
                      }))
                    }
                  />
                </label>
                <div className="obs-card-actions">
                  <button type="submit" className="dash-watering-log-btn" disabled={busy}>
                    {busy ? "Saving…" : "Add note"}
                  </button>
                  {project.status === "active" ? (
                    <button
                      type="button"
                      className="plant-card-side-btn"
                      disabled={busy}
                      onClick={() => handleStatus(project, "resolved")}
                    >
                      Mark resolved
                    </button>
                  ) : (
                    <button
                      type="button"
                      className="plant-card-side-btn"
                      disabled={busy}
                      onClick={() => handleStatus(project, "active")}
                    >
                      Reopen
                    </button>
                  )}
                  <button
                    type="button"
                    className="plant-card-side-btn plant-card-side-btn-danger"
                    disabled={busy}
                    onClick={() => handleDelete(project)}
                  >
                    Delete
                  </button>
                </div>
              </form>
            </article>
          );
        })}
      </div>
    </main>
  );
}

export default ObservationsPage;
