import { useCallback, useEffect, useMemo, useState } from "react";
import { Link } from "react-router-dom";
import AddPlantModal from "../components/AddPlantModal";
import UpcomingCarePanel, { type CareEntry } from "../components/UpcomingCarePanel";
import { fetchObservations, type ObservationProject } from "../api/observations";
import {
  fetchPlants,
  recordFertilizing,
  recordHarvest,
  recordWatering,
  type Plant,
} from "../api/plants";
import {
  daysUntilDate,
  daysUntilDue,
  formatDisplayDate,
  isInUpcomingWindow,
  observationProgress,
} from "../lib/wateringSchedule";

type CareKind = "water" | "harvest" | "fertilize";

const SEVERITY_RANK: Record<ObservationProject["severity"], number> = {
  high: 0,
  medium: 1,
  low: 2,
};

const SEVERITY_LABEL: Record<ObservationProject["severity"], string> = {
  low: "Low",
  medium: "Moderate",
  high: "High",
};

function upcomingCare(
  plants: Plant[],
  frequencyOf: (plant: Plant) => number | null,
  lastOf: (plant: Plant) => string | null,
): CareEntry[] {
  return plants
    .flatMap((plant) => {
      const frequency = frequencyOf(plant);
      if (frequency == null) return [];
      const last = lastOf(plant) ?? plant.created_at;
      return [{ plant, daysUntil: daysUntilDue(last, frequency) }];
    })
    .filter((entry) => isInUpcomingWindow(entry.daysUntil))
    .sort((a, b) => a.daysUntil - b.daysUntil);
}

function checkStatus(nextCheckDate: string): string {
  const days = daysUntilDate(nextCheckDate);
  if (days < 0) return `Check ${Math.abs(days)}d overdue`;
  if (days === 0) return "Check today";
  if (days === 1) return "Check tomorrow";
  return `Next check ${formatDisplayDate(nextCheckDate)}`;
}

function DashboardPage() {
  const [plants, setPlants] = useState<Plant[]>([]);
  const [observations, setObservations] = useState<ObservationProject[]>([]);
  const [addPlantModalOpen, setAddPlantModalOpen] = useState(false);
  const [editingPlant, setEditingPlant] = useState<Plant | null>(null);
  const [recordingKey, setRecordingKey] = useState<string | null>(null);
  const [loadError, setLoadError] = useState<string | null>(null);

  const todayLabel = useMemo(
    () =>
      new Date().toLocaleDateString("en-US", {
        weekday: "short",
        month: "short",
        day: "numeric",
        year: "numeric",
      }),
    [],
  );

  function showAddPlantModal() {
    setEditingPlant(null);
    setAddPlantModalOpen(true);
  }

  function hideAddPlantModal() {
    setAddPlantModalOpen(false);
    setEditingPlant(null);
  }

  const refresh = useCallback(async () => {
    try {
      const [plantData, observationData] = await Promise.all([
        fetchPlants(),
        fetchObservations(),
      ]);
      setPlants(plantData);
      setObservations(observationData);
      setLoadError(null);
    } catch (error) {
      console.error("Error loading dashboard:", error);
      setLoadError("Could not load the dashboard. Check that the API is running.");
    }
  }, []);

  useEffect(() => {
    void refresh();
  }, [refresh]);

  const wateringEntries = useMemo(
    () =>
      upcomingCare(
        plants,
        (plant) => plant.watering_frequency_days,
        (plant) => plant.last_watered_at,
      ),
    [plants],
  );
  const harvestEntries = useMemo(
    () =>
      upcomingCare(
        plants,
        (plant) => plant.harvest_frequency_days,
        (plant) => plant.last_harvested_at,
      ),
    [plants],
  );
  const fertilizingEntries = useMemo(
    () =>
      upcomingCare(
        plants,
        (plant) => plant.fertilizing_frequency_days,
        (plant) => plant.last_fertilized_at,
      ),
    [plants],
  );

  const overdueWaterCount = useMemo(
    () =>
      plants.filter(
        (plant) => daysUntilDue(plant.last_watered_at, plant.watering_frequency_days) < 0,
      ).length,
    [plants],
  );

  const activeObservations = useMemo(
    () =>
      observations
        .filter((project) => project.status === "active")
        .sort((a, b) => {
          const bySeverity = SEVERITY_RANK[a.severity] - SEVERITY_RANK[b.severity];
          if (bySeverity !== 0) return bySeverity;
          return a.next_check_date.localeCompare(b.next_check_date);
        }),
    [observations],
  );

  const featured = activeObservations[0] ?? null;
  const featuredProgress = featured
    ? observationProgress(featured.start_date, featured.next_check_date)
    : null;

  async function confirmCare(kind: CareKind, plant: Plant) {
    const key = `${kind}:${plant.id}`;
    setRecordingKey(key);
    try {
      if (kind === "water") await recordWatering(plant.id);
      else if (kind === "harvest") await recordHarvest(plant.id);
      else await recordFertilizing(plant.id);
      await refresh();
    } catch (error) {
      console.error("Error recording care:", error);
      setLoadError("Could not save that care log. Check the API and try again.");
    } finally {
      setRecordingKey(null);
    }
  }

  function busyId(kind: CareKind): number | null {
    if (!recordingKey?.startsWith(`${kind}:`)) return null;
    return Number(recordingKey.slice(kind.length + 1));
  }

  return (
    <>
      <main className="app app-dashboard">
        <header className="header">
          <div>
            <p className="eyebrow">Smart Plant Care</p>
            <h1 className="dash-main-title">PlantMind Dashboard</h1>
            <p className="subtitle">
              Track watering, harvesting, fertilizing, and plant health observations.
            </p>
            <p className="dash-today-date">{todayLabel}</p>
          </div>

          <button className="add-button" onClick={showAddPlantModal} type="button">
            + Add Plant
          </button>
        </header>

        {loadError ? (
          <p className="modal-form-error dash-load-error" role="alert">
            {loadError}
          </p>
        ) : null}

        <section className="dash-stat-section" aria-label="Summary statistics">
          <div className="dash-stat-grid">
            <Link className="dash-stat-card dash-stat-card--link dash-stat-total" to="/plants">
              <div className="dash-stat-icon dash-stat-icon--green" aria-hidden>
                🌿
              </div>
              <div className="dash-stat-body">
                <span className="dash-stat-value">{plants.length}</span>
                <span className="dash-stat-label">Total Plants</span>
              </div>
            </Link>

            <div className="dash-stat-card dash-stat-overdue">
              <div className="dash-stat-icon dash-stat-icon--red" aria-hidden>
                💧
              </div>
              <div className="dash-stat-body">
                <span className="dash-stat-value">{overdueWaterCount}</span>
                <span className="dash-stat-label">Overdue Water</span>
              </div>
            </div>

            <Link
              className="dash-stat-card dash-stat-card--link dash-stat-monitoring"
              to="/observations"
            >
              <div className="dash-stat-icon dash-stat-icon--blue" aria-hidden>
                👁
              </div>
              <div className="dash-stat-body">
                <span className="dash-stat-value">{activeObservations.length}</span>
                <span className="dash-stat-label">Monitoring</span>
              </div>
            </Link>

            <Link className="dash-stat-card dash-stat-card--link dash-stat-alerts" to="/observations">
              <div className="dash-stat-icon dash-stat-icon--amber" aria-hidden>
                ⚠️
              </div>
              <div className="dash-stat-body">
                <span className="dash-stat-value">
                  {activeObservations.filter((project) => project.severity === "high").length}
                </span>
                <span className="dash-stat-label">Critical Alerts</span>
              </div>
            </Link>
          </div>
        </section>

        <section className="content-grid dash-content-grid">
          <div className="dash-care-stack">
            <UpcomingCarePanel
              title="Upcoming Watering"
              icon="💧"
              emptyMessage="Nothing due today, overdue, or within one day. You’re all caught up for now."
              entries={wateringEntries}
              todayLabel="Water today"
              actionLabel="Log watering"
              busyId={busyId("water")}
              onConfirm={(plant) => void confirmCare("water", plant)}
            />
            <UpcomingCarePanel
              title="Upcoming Harvest"
              icon="✂"
              emptyMessage="No harvests are overdue, due today, or due tomorrow."
              entries={harvestEntries}
              todayLabel="Harvest today"
              actionLabel="Log harvest"
              busyId={busyId("harvest")}
              onConfirm={(plant) => void confirmCare("harvest", plant)}
            />
            <UpcomingCarePanel
              title="Upcoming Fertilizing"
              icon="🌱"
              emptyMessage="No fertilizing is overdue, due today, or due tomorrow. Set a fertilizing frequency when you add or edit a plant."
              entries={fertilizingEntries}
              todayLabel="Fertilize today"
              actionLabel="Log fertilizing"
              busyId={busyId("fertilize")}
              onConfirm={(plant) => void confirmCare("fertilize", plant)}
            />
          </div>

          <div className="panel observation observation-panel-dash">
            <div className="obs-panel-head">
              <h2 className="panel-title-dash panel-title-dash--obs">Active Observation</h2>
              <Link to="/observations">View all</Link>
            </div>

            {featured && featuredProgress ? (
              <>
                <span className={`severity severity--${featured.severity}`}>
                  {SEVERITY_LABEL[featured.severity]}
                </span>
                <h3 className="observation-issue-title">{featured.title}</h3>
                <p className="plant-name">{featured.plant_nickname}</p>
                <p className="description">
                  {featured.description || "No description yet."}
                </p>
                <p className="obs-check-line">{checkStatus(featured.next_check_date)}</p>
                <div className="progress-text">
                  <span className="progress-caption">Observation Progress</span>
                  <span className="progress-caption">
                    Day {featuredProgress.elapsed} / {featuredProgress.total}
                  </span>
                </div>
                <div className="progress-bar">
                  <div
                    className="progress-fill"
                    style={{ width: `${featuredProgress.percent}%` }}
                  />
                </div>
                {activeObservations.length > 1 ? (
                  <p className="obs-more">
                    <Link to="/observations">
                      {activeObservations.length - 1} more active{" "}
                      {activeObservations.length - 1 === 1 ? "observation" : "observations"}
                    </Link>
                  </p>
                ) : null}
              </>
            ) : (
              <p className="dash-upcoming-empty">
                No active issues. Use Report Issue on a plant to start an observation.
              </p>
            )}
          </div>
        </section>
      </main>

      <AddPlantModal
        open={addPlantModalOpen}
        editingPlant={editingPlant}
        onClose={hideAddPlantModal}
        onSaved={refresh}
      />
    </>
  );
}

export default DashboardPage;
