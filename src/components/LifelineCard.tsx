"use client";

import React from "react";
import { useApp } from "@/lib/app-shell";

export type LifelineDay = { date: string; balance: number };
export type LifelineEvent = { name: string; date: string; budget: number };

type Props = {
  days: LifelineDay[];
  events: LifelineEvent[];
  incomeDate: string | null;
  incomeAmount: number | null;
};

const shortDate = (d: string) =>
  new Date(`${d}T00:00:00`).toLocaleDateString("en-MY", { day: "numeric", month: "short" });

export function LifelineCard({ days, events, incomeDate, incomeAmount }: Props) {
  const { malay } = useApp();
  const n = days.length;

  if (n < 2) {
    return (
      <div className="rounded-3xl bg-card shadow-card px-4 pt-3.5 pb-2.5 font-display">
        <div className="text-[14.5px] font-extrabold">{malay ? "Talian hayat" : "Lifeline"}</div>
        <div className="text-[11px] text-ink-soft">{malay ? "Baki anda, hari demi hari, sehingga elaun" : "Your balance, day by day, until allowance"}</div>
        <div className="py-6 text-center text-[12px] text-ink-soft">Not enough data yet</div>
      </div>
    );
  }

  const balances = days.map((d) => d.balance);
  const lo = Math.min(0, ...balances);
  const hi = Math.max(...balances, 1);
  const x = (i: number) => 4 + i * (314 / (n - 1));
  const y = (b: number) => 94 - ((b - lo) / (hi - lo)) * 76;

  const minIdx = balances.reduce((best, b, i) => (b < balances[best] ? i : best), 0);
  const min = days[minIdx];

  const lastShort = shortDate(days[n - 1].date);
  const midIdx = Math.floor((n - 1) / 2);
  const midShort = shortDate(days[midIdx].date);

  // biggest event within the visible range
  let bigEvent: LifelineEvent | null = null;
  let bigEventIdx = -1;
  for (const e of events) {
    const i = days.findIndex((d) => d.date === e.date);
    if (i >= 0 && (!bigEvent || e.budget > bigEvent.budget)) {
      bigEvent = e;
      bigEventIdx = i;
    }
  }

  const incomeIdx = incomeDate ? days.findIndex((d) => d.date === incomeDate) : -1;

  const ariaLabel = `Lifeline: balance from RM${balances[0].toFixed(0)} today to RM${balances[n - 1].toFixed(0)} on ${lastShort}. Lowest RM${min.balance.toFixed(0)} on ${shortDate(min.date)}.`;

  return (
    <div className="rounded-3xl bg-card shadow-card px-4 pt-3.5 pb-2.5 font-display">
      <div className="flex items-start justify-between">
        <div>
          <div className="text-[14.5px] font-extrabold">{malay ? "Talian hayat" : "Lifeline"}</div>
          <div className="text-[11px] text-ink-soft">{malay ? "Baki anda, hari demi hari, sehingga elaun" : "Your balance, day by day, until allowance"}</div>
        </div>
        <div className="text-right">
          <div className="text-[10.5px] text-ink-soft">{malay ? "Titik terendah" : "Lowest point"}</div>
          <div className="text-[15px] font-extrabold text-warn">
            RM{min.balance.toFixed(0)} · {shortDate(min.date)}
          </div>
        </div>
      </div>

      {n < 2 ? null : (
        <figure aria-label={ariaLabel} className="mt-1">
          <svg viewBox="0 0 326 104" style={{ width: "100%", height: "auto", display: "block" }} aria-hidden="true">
            <path d="M4 94 H322" stroke="#E8DECF" />

            {lo < 0 && (
              <line
                x1={4}
                x2={322}
                y1={y(0)}
                y2={y(0)}
                stroke="#B84235"
                strokeDasharray="4 4"
                strokeWidth={1.5}
              />
            )}

            <polygon
              points={`${days.map((d, i) => `${x(i)},${y(d.balance)}`).join(" ")} ${x(n - 1)},94 4,94`}
              fill="#DDE7CF"
              fillOpacity={0.7}
            />
            <polyline
              points={days.map((d, i) => `${x(i)},${y(d.balance)}`).join(" ")}
              fill="none"
              stroke="#5C7550"
              strokeWidth={2.6}
              strokeLinecap="round"
              strokeLinejoin="round"
            />

            {bigEvent && (
              <>
                <circle
                  cx={x(bigEventIdx)}
                  cy={y(days[bigEventIdx].balance)}
                  r={4.5}
                  fill="#FFFBF5"
                  stroke="#8F5A1E"
                  strokeWidth={2}
                />
                <text
                  x={Math.min(266, Math.max(60, x(bigEventIdx)))}
                  y={Math.max(11, y(days[bigEventIdx].balance) - 13)}
                  textAnchor="middle"
                  fontSize={10.5}
                  fontWeight={700}
                  fontFamily="Plus Jakarta Sans, sans-serif"
                  fill="#8F5A1E"
                  stroke="#FFFBF5"
                  strokeWidth={3}
                  strokeLinejoin="round"
                  paintOrder="stroke"
                >
                  {bigEvent.name} −RM{bigEvent.budget}
                </text>              </>
            )}

            {incomeIdx >= 0 && incomeAmount != null && (
              <>
                <circle
                  cx={x(incomeIdx)}
                  cy={y(days[incomeIdx].balance)}
                  r={4.5}
                  fill="#5C7550"
                  stroke="#FFFBF5"
                  strokeWidth={2}
                />
                <text
                  x={x(incomeIdx)}
                  y={Math.max(11, y(days[incomeIdx].balance) - 12)}
                  textAnchor={x(incomeIdx) > 163 ? "end" : "start"}
                  fontSize={10.5}
                  fontWeight={700}
                  fontFamily="Plus Jakarta Sans, sans-serif"
                  fill="#3F5537"
                  stroke="#FFFBF5"
                  strokeWidth={3}
                  strokeLinejoin="round"
                  paintOrder="stroke"
                >
                  +RM{incomeAmount} {malay ? "elaun" : "allowance"}
                </text>
              </>
            )}

            {incomeIdx < 0 && incomeDate && incomeDate > days[n - 1].date && incomeAmount != null && (
              <text
                x={318}
                y={Math.max(11, 10)}
                textAnchor="end"
                fontSize={10.5}
                fontWeight={700}
                fontFamily="Plus Jakarta Sans, sans-serif"
                fill="#3F5537"
                stroke="#FFFBF5"
                strokeWidth={3}
                strokeLinejoin="round"
                paintOrder="stroke"
              >
                +RM{incomeAmount} {malay ? "elaun" : "allowance"}
              </text>
            )}

            <circle cx={x(0)} cy={y(balances[0])} r={5} fill="#22271F" stroke="#FFFBF5" strokeWidth={2} />
            <circle cx={x(minIdx)} cy={y(min.balance)} r={5} fill="#D9822B" stroke="#FFFBF5" strokeWidth={2} />

            <text
              x={x(0) + 8}
              y={Math.max(11, y(balances[0]) - 10)}
              fontSize={10.5}
              fontWeight={700}
              fontFamily="Plus Jakarta Sans, sans-serif"
              fill="#22271F"
              stroke="#FFFBF5"
              strokeWidth={3}
              strokeLinejoin="round"
              paintOrder="stroke"
            >
              RM{balances[0].toFixed(0)} {malay ? "sekarang" : "now"}
            </text>
          </svg>

          <div className="flex justify-between text-[10.5px] text-ink-soft mt-0.5">
            <span className="font-bold text-ink">{malay ? "Hari ini" : "Today"}</span>
            <span>{midShort}</span>
            <span>{lastShort}</span>
          </div>
        </figure>
      )}
    </div>
  );
}

export default LifelineCard;
