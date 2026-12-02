"use client";

import { useEffect, useRef, useState, type ChangeEvent } from "react";
import { fetchCalendar, parseCalendar, saveCalendarPeriods, type CalendarPeriod } from "@/lib/client";
import { ErrorNote, Button } from "@/components/ui";
import { addDays, daysBetween } from "@/lib/dates";

const KIND_BG: Record<CalendarPeriod["kind"], string> = {
  term: "bg-forest",
  break: "bg-[#F5D27A]",
  exam: "bg-amber",
  holiday: "bg-sage",
};

const PREVIEW_PERIODS: CalendarPeriod[] = [
  { kind: "term", label: "Semester 1", start_date: "2026-10-03", end_date: "2026-12-15" },
  { kind: "break", label: "Semester break", start_date: "2026-12-30", end_date: "2027-02-10" },
];

const shortDate = (d: string) =>
  new Date(`${d}T00:00:00`).toLocaleDateString("en-MY", { day: "numeric", month: "short" });

export default function SemesterCard({ previewMode, today }: { previewMode: boolean; today: string }) {
  const [periods, setPeriods] = useState<CalendarPeriod[] | null>(null);
  const [pasted, setPasted] = useState<CalendarPeriod[] | null>(null);
  const [textOpen, setTextOpen] = useState(false);
  const [text, setText] = useState("");
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  const fileRef = useRef<HTMLInputElement>(null);

  useEffect(() => {
    if (previewMode) {
      setPeriods(PREVIEW_PERIODS);
      return;
    }
    fetchCalendar()
      .then((r) => setPeriods(r.periods))
      .catch((err: Error) => setError(err.message || "Could not load the calendar."));
  }, [previewMode]);

  const current =
    periods?.find((p) => p.start_date <= today && today <= p.end_date) ??
    periods?.find((p) => p.start_date > today);

  const nextBreak = periods
    ?.filter((p) => p.kind === "break" && p.end_date >= today)
    .sort((a, b) => a.start_date.localeCompare(b.start_date))[0];

  // timeline window: today − 30 days → today + 70 days
  const winStart = addDays(today, -30);
  const winEnd = addDays(today, 70);
  const winDays = 101;
  const segments =
    periods
      ?.filter((p) => p.end_date >= winStart && p.start_date <= winEnd)
      .map((p) => {
        const start = p.start_date < winStart ? winStart : p.start_date;
        const end = p.end_date > winEnd ? winEnd : p.end_date;
        return {
          ...p,
          left: (daysBetween(winStart, start) / winDays) * 100,
          width: ((daysBetween(start, end) + 1) / winDays) * 100,
        };
      }) ?? [];
  const tickLeft = (30 / winDays) * 100;

  const onPhoto = async (e: ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    e.target.value = "";
    if (!file) return;
    setError("");
    setBusy(true);
    try {
      // resize before upload: max side 1600px, jpeg 0.8
      const bitmap = await createImageBitmap(file);
      const scale = Math.min(1, 1600 / Math.max(bitmap.width, bitmap.height));
      const canvas = document.createElement("canvas");
      canvas.width = Math.round(bitmap.width * scale);
      canvas.height = Math.round(bitmap.height * scale);
      canvas.getContext("2d")?.drawImage(bitmap, 0, 0, canvas.width, canvas.height);
      const image = canvas.toDataURL("image/jpeg", 0.8);
      const r = await parseCalendar({ image });
      setPasted(r.periods);
    } catch (err) {
      const status = (err as { status?: number }).status;
      if (status === 429) setError("Too many tries, wait a minute");
      else setError(err instanceof Error ? err.message : "Could not read the calendar.");
    } finally {
      setBusy(false);
    }
  };

  const readText = async () => {
    if (!text.trim()) return;
    setError("");
    setBusy(true);
    try {
      const r = await parseCalendar({ text });
      setPasted(r.periods);
    } catch (err) {
      const status = (err as { status?: number }).status;
      if (status === 429) setError("Too many tries, wait a minute");
      else setError(err instanceof Error ? err.message : "Could not read the calendar.");
    } finally {
      setBusy(false);
    }
  };

  const saveAll = async () => {
    if (!pasted) return;
    setError("");
    setBusy(true);
    try {
      await saveCalendarPeriods(pasted);
      setPasted(null);
      const r = await fetchCalendar();
      setPeriods(r.periods);
    } catch (err) {
      setError(err instanceof Error ? err.message : "Could not save the dates.");
    } finally {
      setBusy(false);
    }
  };

  return (
    <div className="rounded-[20px] bg-leaf p-3.5">
      <div className="flex items-start justify-between gap-3">
        <div>
          <p className="text-[14.5px] font-semibold text-ink">
            {current ? `${current.label} ends ${shortDate(current.end_date)}` : "No semester dates yet"}
          </p>
        </div>
        {nextBreak && (
          <p className="shrink-0 text-right text-[12px] font-medium text-ink-soft">
            Break from {shortDate(nextBreak.start_date)}
          </p>
        )}
      </div>

      {periods && periods.length > 0 ? (
        <div className="relative mt-3 h-2.5">
          <div className="absolute inset-0 rounded-full bg-ink/10" />
          {segments.map((s, i) => (
            <div
              key={i}
              className={`${KIND_BG[s.kind]} absolute top-0 h-full rounded-full`}
              style={{ left: `${s.left}%`, width: `${s.width}%` }}
            />
          ))}
          <div className="absolute top-[-2px] h-[16px] w-[4px] rounded-full bg-night" style={{ left: `${tickLeft}%` }} />
        </div>
      ) : (
        <p className="mt-2 text-[12.5px] text-ink-soft">
          Add your semester dates so the lifeline knows when your spending changes.
        </p>
      )}

      {pasted && (
        <div className="mt-3 rounded-[14px] bg-card p-3">
          <p className="text-[12.5px] font-semibold text-ink">We found these periods — check before saving:</p>
          <ul className="mt-2 space-y-1.5">
            {pasted.map((p, i) => (
              <li key={i} className="flex items-center gap-2 text-[12.5px] text-ink">
                <span className={`rounded-full px-2 py-0.5 text-[10.5px] font-semibold uppercase text-white ${KIND_BG[p.kind]}`}>
                  {p.kind}
                </span>
                <span className="flex-1 truncate">{p.label}</span>
                <span className="text-ink-soft">
                  {shortDate(p.start_date)} → {shortDate(p.end_date)}
                </span>
              </li>
            ))}
          </ul>
          <div className="mt-3 flex gap-2">
            <Button className="flex-1" disabled={busy} onClick={() => void saveAll()}>
              Save all
            </Button>
            <Button variant="ghost" disabled={busy} onClick={() => setPasted(null)}>
              Cancel
            </Button>
          </div>
        </div>
      )}

      {error && <ErrorNote message={error} />}

      {textOpen && (
        <div className="mt-3 rounded-[14px] bg-card p-3">
          <textarea
            value={text}
            onChange={(e) => setText(e.target.value)}
            rows={5}
            placeholder="Paste your academic calendar text here…"
            className="w-full rounded-[10px] border border-line bg-cream p-2 text-[12.5px] text-ink outline-none placeholder:text-ink-soft"
          />
          <Button className="mt-2 w-full" disabled={busy || !text.trim()} onClick={() => void readText()}>
            Read
          </Button>
        </div>
      )}

      <div className="mt-3 flex gap-2">
        <Button variant="soft" className="flex-1" disabled={busy} onClick={() => fileRef.current?.click()}>
          Scan calendar photo
        </Button>
        <Button variant="soft" className="flex-1" disabled={busy} onClick={() => setTextOpen((v) => !v)}>
          Paste text
        </Button>
      </div>
      <input ref={fileRef} type="file" accept="image/*" capture="environment" className="hidden" onChange={(e) => void onPhoto(e)} />
    </div>
  );
}
