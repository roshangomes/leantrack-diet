/**
 * Timezone-safe local calendar date helpers (YYYY-MM-DD).
 * Avoids Date.toISOString() UTC shifts when users are in non-UTC timezones.
 */
export function toLocalDateIso(date: Date = new Date()): string {
  const year = date.getFullYear();
  const month = String(date.getMonth() + 1).padStart(2, "0");
  const day = String(date.getDate()).padStart(2, "0");
  return `${year}-${month}-${day}`;
}

export function parseLocalDate(iso: string): Date {
  const [y, m, d] = iso.split("-").map(Number);
  return new Date(y, (m || 1) - 1, d || 1, 12, 0, 0);
}

export function addDaysLocal(iso: string, days: number): string {
  const dt = parseLocalDate(iso);
  dt.setDate(dt.getDate() + days);
  return toLocalDateIso(dt);
}

export function getWeekDaysLocal(anchorIso: string) {
  const base = parseLocalDate(anchorIso);
  const dayOfWeek = base.getDay();
  const start = new Date(base);
  start.setDate(base.getDate() - dayOfWeek);

  return Array.from({ length: 7 }, (_, i) => {
    const d = new Date(start);
    d.setDate(start.getDate() + i);
    return {
      iso: toLocalDateIso(d),
      letter: d.toLocaleDateString("en-US", { weekday: "narrow" }),
      num: String(d.getDate()).padStart(2, "0"),
    };
  });
}
