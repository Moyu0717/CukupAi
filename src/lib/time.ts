// "Today" is always the Malaysian calendar date. Vercel servers run in UTC,
// so never use new Date().toISOString().slice(0, 10) for this.
export const APP_TIME_ZONE = "Asia/Kuala_Lumpur";

export function todayMY(now: Date = new Date()): string {
  // en-CA formats as YYYY-MM-DD
  return new Intl.DateTimeFormat("en-CA", {
    timeZone: APP_TIME_ZONE,
    year: "numeric",
    month: "2-digit",
    day: "2-digit",
  }).format(now);
}
