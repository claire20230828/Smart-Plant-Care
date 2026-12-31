import type { CSSProperties } from "react";
import { careBadgeLabel, type CareBadgeKind } from "../lib/wateringSchedule";
import type { Plant } from "../api/plants";

function thumbPlaceholderStyle(plantId: number): CSSProperties {
  const hue = ((plantId * 47) % 360) + 80;
  return {
    background: `linear-gradient(145deg, hsl(${hue}, 28%, 88%) 0%, hsl(${hue}, 35%, 72%) 100%)`,
  };
}

function statusPillClass(kind: CareBadgeKind): string {
  if (kind === "overdue") return "dash-pill-status dash-pill-status--overdue";
  if (kind === "today") return "dash-pill-status dash-pill-status--today";
  return "dash-pill-status dash-pill-status--tomorrow";
}

export type CareEntry = {
  plant: Plant;
  daysUntil: number;
};

type UpcomingCarePanelProps = {
  title: string;
  icon: string;
  emptyMessage: string;
  entries: CareEntry[];
  todayLabel: string;
  actionLabel: string;
  busyId: number | null;
  onConfirm: (plant: Plant) => void;
};

function UpcomingCarePanel({
  title,
  icon,
  emptyMessage,
  entries,
  todayLabel,
  actionLabel,
  busyId,
  onConfirm,
}: UpcomingCarePanelProps) {
  return (
    <div className="panel panel-upcoming">
      <h2 className="panel-title-dash">
        <span className="panel-title-dash-icon" aria-hidden>
          {icon}
        </span>
        {title}
      </h2>
      <div className="dash-plant-list">
        {entries.length === 0 ? <p className="dash-upcoming-empty">{emptyMessage}</p> : null}
        {entries.map(({ plant, daysUntil }) => {
          const badge = careBadgeLabel(daysUntil, todayLabel);
          if (!badge) return null;
          const busy = busyId === plant.id;
          return (
            <div className="dashboard-plant-row" key={plant.id}>
              <div
                className="dashboard-plant-thumb"
                style={thumbPlaceholderStyle(plant.id)}
                aria-hidden
              />
              <div className="dashboard-plant-text">
                <h3 className="dashboard-plant-name">{plant.nickname}</h3>
                <p className="dashboard-plant-sci">{plant.scientific_name}</p>
              </div>
              <div className="dashboard-plant-pills">
                <span className={statusPillClass(badge.kind)}>
                  <span aria-hidden>{icon}</span> {badge.label}
                </span>
                <button
                  type="button"
                  className="dash-watering-log-btn"
                  disabled={busy}
                  onClick={() => onConfirm(plant)}
                >
                  {busy ? "Saving…" : actionLabel}
                </button>
              </div>
            </div>
          );
        })}
      </div>
    </div>
  );
}

export default UpcomingCarePanel;
