const API_BASE = "http://127.0.0.1:8000";

export type ObservationSeverity = "low" | "medium" | "high";
export type ObservationStatus = "active" | "resolved";

export type ObservationLog = {
  id: number;
  project_id: number;
  note: string;
  image_url: string | null;
  created_at: string;
};

export type ObservationProject = {
  id: number;
  plant_id: number;
  plant_nickname: string;
  plant_scientific_name: string;
  title: string;
  description: string;
  ai_diagnosis: string | null;
  severity: ObservationSeverity;
  status: ObservationStatus;
  start_date: string;
  next_check_date: string;
  created_at: string;
  logs: ObservationLog[];
};

export type ObservationCreateBody = {
  plant_id: number;
  title: string;
  description: string;
  severity: ObservationSeverity;
  next_check_date: string;
};

export type ObservationUpdateBody = {
  title?: string;
  description?: string;
  severity?: ObservationSeverity;
  status?: ObservationStatus;
  next_check_date?: string;
};

export type ObservationLogCreateBody = {
  note: string;
  image_url?: string | null;
};

async function readError(response: Response): Promise<string> {
  const text = await response.text();
  try {
    const body = JSON.parse(text) as { detail?: unknown };
    if (typeof body.detail === "string") return body.detail;
  } catch {
    /* response was not JSON */
  }
  return text || `HTTP ${response.status}`;
}

export async function fetchObservations(): Promise<ObservationProject[]> {
  const response = await fetch(`${API_BASE}/observations`);
  if (!response.ok) throw new Error(await readError(response));
  return response.json();
}

export async function createObservation(
  body: ObservationCreateBody,
): Promise<ObservationProject> {
  const response = await fetch(`${API_BASE}/observations`, {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify(body),
  });
  if (!response.ok) throw new Error(await readError(response));
  return response.json();
}

export async function updateObservation(
  id: number,
  body: ObservationUpdateBody,
): Promise<ObservationProject> {
  const response = await fetch(`${API_BASE}/observations/${id}`, {
    method: "PUT",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify(body),
  });
  if (!response.ok) throw new Error(await readError(response));
  return response.json();
}

export async function addObservationLog(
  id: number,
  body: ObservationLogCreateBody,
): Promise<ObservationProject> {
  const response = await fetch(`${API_BASE}/observations/${id}/logs`, {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify(body),
  });
  if (!response.ok) throw new Error(await readError(response));
  return response.json();
}

export async function deleteObservation(id: number): Promise<void> {
  const response = await fetch(`${API_BASE}/observations/${id}`, {
    method: "DELETE",
  });
  if (!response.ok) throw new Error(await readError(response));
}
