// Plain YYYY-MM-DD date helpers. Dates are treated as calendar days with no time zone.

export function addDays(date: string, days: number): string {
  const d = new Date(`${date}T00:00:00Z`);
  d.setUTCDate(d.getUTCDate() + days);
  return d.toISOString().slice(0, 10);
}

export function daysBetween(from: string, to: string): number {
  const a = Date.parse(`${from}T00:00:00Z`);
  const b = Date.parse(`${to}T00:00:00Z`);
  return Math.round((b - a) / 86_400_000);
}

export function isIsoDate(value: unknown): value is string {
  if (typeof value !== "string" || !/^\d{4}-\d{2}-\d{2}$/.test(value)) return false;
  const d = new Date(`${value}T00:00:00Z`);
  return !Number.isNaN(d.getTime()) && d.toISOString().slice(0, 10) === value;
}

/**
 * Lenient date input for user-typed fields: accepts YYYY-MM-DD, YYYY-M-D,
 * YYYY/M/D and D/M/YYYY (Malaysian day-first order). Returns YYYY-MM-DD,
 * or null when unparseable. Empty string counts as "no date" (null).
 */
export function normalizeDate(value: unknown): string | null {
  if (value == null || value === "") return null;
  if (typeof value !== "string") return null;
  const v = value.trim();

  const iso = v.match(/^(\d{4})[-/](\d{1,2})[-/](\d{1,2})$/); // year first
  const dmy = v.match(/^(\d{1,2})[-/.](\d{1,2})[-/.](\d{4})$/); // day first (Malaysian)
  const parts = iso ? [iso[1], iso[2], iso[3]] : dmy ? [dmy[3], dmy[2], dmy[1]] : null; // [year, month, day]
  if (!parts) return null;
  const y = Number(parts[0]);
  if (y < 2000) return null; // "01-01-2027" must not parse as year 01

  const two = (n: string) => n.padStart(2, "0");
  const candidate = `${y}-${two(parts[1])}-${two(parts[2])}`;
  return isIsoDate(candidate) ? candidate : null;
}
