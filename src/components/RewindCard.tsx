"use client";

import { useState } from "react";
import { fetchRewind, type Rewind } from "@/lib/client";
import { rm } from "@/components/ui";
import { useApp } from "@/lib/app-shell";
import { ClockIcon } from "@/components/icons";

const CHIPS = ["bubble tea", "grab", "shopee", "food delivery"];

const fakeSide = (safe_to_spend: number): Rewind["actual"] => ({
  safe_to_spend,
  end_balance: 0,
  risk_date: null,
  shortfall_date: null,
  allowance_today: 0,
});

const previewRewind = (): Rewind => ({
  count: 4,
  amount: 36,
  actual: fakeSide(7.63),
  rewound: fakeSide(43.63),
  extra_days_covered: 0,
  transactions: [],
});

export default function RewindCard() {
  const { previewMode } = useApp();
  const [keyword, setKeyword] = useState("");
  const [custom, setCustom] = useState("");
  const [result, setResult] = useState<Rewind | null>(null);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");

  const select = async (kw: string) => {
    setKeyword(kw);
    setError("");
    setBusy(true);
    try {
      setResult(previewMode ? previewRewind() : await fetchRewind({ keyword: kw, days: 14 }));
    } catch (err) {
      setError(err instanceof Error ? err.message : "Rewind failed.");
    } finally {
      setBusy(false);
    }
  };

  const n = result?.extra_days_covered ?? 0;

  return (
    <div className="rounded-[20px] bg-butter p-3.5">
      <div className="flex items-center justify-between">
        <p className="flex items-center gap-1.5 text-[13px] font-semibold text-ink">
          <ClockIcon size={15} /> Rewind{keyword ? ` · ${keyword}` : ""}
        </p>
        <span className="text-[11.5px] text-ink-soft">last 14 days</span>
      </div>

      <div className="mt-2.5 flex flex-wrap gap-1.5">
        {CHIPS.map((chip) => (
          <button
            key={chip}
            onClick={() => void select(chip)}
            className={`h-[30px] rounded-full px-3 text-[11.5px] font-semibold transition-all ${
              keyword === chip ? "bg-night text-white" : "bg-card/70 text-ink-soft hover:text-ink"
            }`}
          >
            {chip}
          </button>
        ))}
        <input
          placeholder="Something else…"
          value={custom}
          onChange={(e) => setCustom(e.target.value)}
          onKeyDown={(e) => {
            if (e.key === "Enter" && custom.trim()) void select(custom.trim());
          }}
          className="h-[30px] w-32 rounded-full bg-card/70 px-3 text-[11.5px] text-ink placeholder:text-ink-soft focus:outline-none"
        />
      </div>

      {busy && <p className="mt-2.5 text-[13px] text-ink-soft">Looking back…</p>}
      {error && <p className="mt-2.5 text-[13px] text-risk">{error}</p>}

      {result && !busy && (
        <p className="mt-2.5 text-[13px] leading-relaxed text-ink">
          {result.count === 0
            ? `No ${keyword} in the last 14 days. Nice.`
            : `${result.count} times, ${rm(result.amount)}. Without them, today's safe-to-spend would be ${rm(result.rewound.safe_to_spend)} instead of ${rm(result.actual.safe_to_spend)}.`}
          {result.count > 0 && n > 0 && ` That's ${n} more day${n === 1 ? "" : "s"} covered.`}
        </p>
      )}

      <p className="mt-2 text-[11.5px] text-ink-soft">Simulation only. Your records won&apos;t change.</p>
    </div>
  );
}
