/** Parse YYYY-MM-DD (or ISO prefix) as local calendar date. */
export function parseDateOnly(iso: string): Date {
  const dayPart = iso.split("T")[0] ?? iso;
  const [y, m, d] = dayPart.split("-").map(Number);
  return new Date(y, m - 1, d);
}

export function startOfLocalDay(d: Date): Date {
  return new Date(d.getFullYear(), d.getMonth(), d.getDate());
}

/**
 * Calendar days from today until the next due date.
 * Last completed + frequency = due date; compare to today.
 * Negative = overdue by that many days.
 */
export function daysUntilDue(lastIso: string, frequencyDays: number): number {
  const last = startOfLocalDay(parseDateOnly(lastIso));
  const due = new Date(last);
  due.setDate(due.getDate() + frequencyDays);
  const today = startOfLocalDay(new Date());
  return Math.round(
    (startOfLocalDay(due).getTime() - today.getTime()) / 86_400_000,
  );
}

export function daysUntilWateringDue(
  lastWateredIso: string,
  wateringFrequencyDays: number,
): number {
  return daysUntilDue(lastWateredIso, wateringFrequencyDays);
}

/** Days from today until a calendar date. Negative means that date has passed. */
export function daysUntilDate(iso: string): number {
  const target = startOfLocalDay(parseDateOnly(iso));
  const today = startOfLocalDay(new Date());
  return Math.round((target.getTime() - today.getTime()) / 86_400_000);
}

export function formatDisplayDate(iso: string): string {
  return parseDateOnly(iso).toLocaleDateString("en-US", {
    month: "short",
    day: "numeric",
    year: "numeric",
  });
}

/** Upcoming list: overdue, due today, or due tomorrow only. */
export function isInUpcomingWindow(daysUntil: number): boolean {
  return daysUntil <= 1;
}

export function isInUpcomingWateringWindow(daysUntil: number): boolean {
  return isInUpcomingWindow(daysUntil);
}

export type CareBadgeKind = "overdue" | "today" | "tomorrow";
export type WateringBadgeKind = CareBadgeKind;

export function careBadgeLabel(
  daysUntil: number,
  todayLabel: string,
): { kind: CareBadgeKind; label: string } | null {
  if (!isInUpcomingWindow(daysUntil)) return null;
  if (daysUntil < 0) {
    return { kind: "overdue", label: `${Math.abs(daysUntil)}d overdue` };
  }
  if (daysUntil === 0) {
    return { kind: "today", label: todayLabel };
  }
  return { kind: "tomorrow", label: "in 1d" };
}

export function wateringBadgeLabel(daysUntil: number): {
  kind: WateringBadgeKind;
  label: string;
} | null {
  return careBadgeLabel(daysUntil, "Water today");
}

/** Progress from an observation start date toward its next check date. */
export function observationProgress(
  startIso: string,
  nextIso: string,
): { elapsed: number; total: number; percent: number } {
  const start = startOfLocalDay(parseDateOnly(startIso));
  const next = startOfLocalDay(parseDateOnly(nextIso));
  const today = startOfLocalDay(new Date());
  const total = Math.max(
    1,
    Math.round((next.getTime() - start.getTime()) / 86_400_000),
  );
  const elapsed = Math.min(
    total,
    Math.max(0, Math.round((today.getTime() - start.getTime()) / 86_400_000)),
  );
  return { elapsed, total, percent: Math.round((elapsed / total) * 100) };
}
