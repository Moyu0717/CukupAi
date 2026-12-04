import { addDays, daysBetween } from "./dates";

// Public holidays by country / Malaysian state, from officeholidays.com iCal feeds
// (one feed per state, so state-only holidays are already filtered). Cached for a day.

export const MY_STATES: Record<string, string> = {
  JHR: "johor", KDH: "kedah", KTN: "kelantan", KUL: "kuala-lumpur", LBN: "labuan", MLK: "melaka",
  NSN: "negeri-sembilan", PHG: "pahang", PNG: "penang", PRK: "perak", PLS: "perlis", PJY: "putrajaya",
  SBH: "sabah", SWK: "sarawak", SGR: "selangor", TRG: "terengganu",
};

const COUNTRIES: Record<string, string> = {
  MY: "malaysia", SG: "singapore", ID: "indonesia", TH: "thailand", BN: "brunei", PH: "philippines",
  VN: "vietnam", CN: "china", HK: "hong-kong", TW: "taiwan", JP: "japan", KR: "south-korea",
  IN: "india", AU: "australia", GB: "united-kingdom", US: "usa",
};

export interface Holiday {
  date: string;
  name: string;
}

export function feedUrl(country: string, stateCode?: string | null): string | null {
  const c = COUNTRIES[country?.toUpperCase()];
  if (!c) return null;
  const state = country.toUpperCase() === "MY" && stateCode ? MY_STATES[stateCode.toUpperCase()] : undefined;
  return `https://www.officeholidays.com/ics-clean/${c}${state ? `/${state}` : ""}`;
}

const toIso = (v: string) => `${v.slice(0, 4)}-${v.slice(4, 6)}-${v.slice(6, 8)}`;

/** Minimal iCal reader: all-day VEVENTs, DTEND exclusive (multi-day holidays expand). */
export function parseIcs(ics: string): Holiday[] {
  const lines = ics.replace(/\r?\n[ \t]/g, "").split(/\r?\n/);
  const out: Holiday[] = [];
  let ev: { start?: string; end?: string; name?: string } | null = null;
  for (const line of lines) {
    if (line === "BEGIN:VEVENT") ev = {};
    else if (line === "END:VEVENT" && ev) {
      if (ev.start) {
        const start = toIso(ev.start);
        const end = ev.end ? toIso(ev.end) : addDays(start, 1);
        // cap only guards against a broken feed; real holidays are 1-3 days (ILMUcode review #15)
        if (daysBetween(start, end) > 31) console.warn("[holidays] unusually long event:", ev.name, start, end);
        for (let d = start, i = 0; d < end && i < 31; d = addDays(d, 1), i++) {
          out.push({ date: d, name: (ev.name ?? "Holiday").replace(/\\,/g, ",").replace(/\\n/g, " ").trim() });
        }
      }
      ev = null;
    } else if (ev) {
      const m = /^([A-Z-]+)(?:;[^:]*)?:(.*)$/.exec(line);
      if (!m) continue;
      if (m[1] === "DTSTART") ev.start = m[2].slice(0, 8);
      else if (m[1] === "DTEND") ev.end = m[2].slice(0, 8);
      else if (m[1] === "SUMMARY") ev.name = m[2];
    }
  }
  return out.sort((a, b) => a.date.localeCompare(b.date));
}

const cache = new Map<string, { at: number; data: Holiday[] }>();
const DAY_MS = 86_400_000;

/** Never throws: if the feed is down, the lifeline just treats those days as normal days. */
export async function getHolidays(country: string, stateCode?: string | null): Promise<{ holidays: Holiday[]; source: string | null }> {
  const url = feedUrl(country, stateCode);
  if (!url) return { holidays: [], source: null };
  const hit = cache.get(url);
  if (hit && Date.now() - hit.at < DAY_MS) return { holidays: hit.data, source: url };
  try {
    // Next data cache is shared across cold Vercel instances, so this stops blocking /api/state etc.
    const res = await fetch(url, { next: { revalidate: 86400 }, signal: AbortSignal.timeout(1500) }); // also cached by the Map above
    if (!res.ok) throw new Error(`status ${res.status}`);
    const data = parseIcs(await res.text());
    cache.set(url, { at: Date.now(), data });
    return { holidays: data, source: url };
  } catch (err) {
    console.warn("[holidays] feed failed:", url, err);
    return { holidays: hit?.data ?? [], source: hit ? url : null };
  }
}

/** Holidays the user added (state-declared at short notice, campus days off): ILMUcode review #9. */
export function ownHolidays(periods: { kind: string; label: string | null; start_date: string; end_date: string }[]): Holiday[] {
  const out: Holiday[] = [];
  for (const p of periods) {
    if (p.kind !== "holiday") continue;
    for (let d = p.start_date, i = 0; d <= p.end_date && i < 31; d = addDays(d, 1), i++) out.push({ date: d, name: p.label ?? "Holiday" });
  }
  return out;
}
