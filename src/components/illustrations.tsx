// Hand-drawn style botanical illustrations as inline SVGs (original assets).
// Kept in a dedicated file so they can later be exported as separate SVG files.

export function SproutLogo({ className = "" }: { className?: string }) {
  return (
    <svg viewBox="0 0 64 44" fill="none" className={className} aria-hidden="true">
      <path d="M32 38 C32 31 32 26 32 21" stroke="#5B7A5B" strokeWidth="2.6" strokeLinecap="round" />
      <path d="M32 26 c -8 -2 -12 -7 -13 -15 8 1 12 6 13 15z" fill="#8FAF8A" />
      <path d="M32 22 c 8 -3 12 -8 13 -16 -8 2 -12 7 -13 16z" fill="#5B7A5B" />
      <ellipse cx="32" cy="39" rx="9" ry="2.5" fill="#D9B892" opacity="0.55" />
    </svg>
  );
}

export function JournalGrowth({ className = "" }: { className?: string }) {
  // Open journal with three growth stages: seed → seedling → flowering
  return (
    <svg viewBox="0 0 320 180" fill="none" className={className} aria-hidden="true">
      <path d="M28 96 C28 88 34 84 44 84 L276 84 C286 84 292 88 292 96 L292 148 C292 156 286 160 276 160 L44 160 C34 160 28 156 28 148 Z"
        fill="#FFFCF6" stroke="#253328" strokeWidth="2.2" strokeLinecap="round" />
      <path d="M160 84 L160 160" stroke="#E6E1D4" strokeWidth="2" />
      {Array.from({ length: 9 }).map((_, i) => (
        <path key={i} d={`M${52 + i * 27} 84 c 3 -8 8 -8 11 0`} stroke="#8FAF8A" strokeWidth="2" strokeLinecap="round" />
      ))}
      {/* seed */}
      <ellipse cx="80" cy="146" rx="7" ry="5" fill="#D9B892" />
      <path d="M80 141 C80 134 78 130 74 126" stroke="#5B7A5B" strokeWidth="2.4" strokeLinecap="round" />
      <path d="M74 126 c -5 -2 -8 -6 -9 -11 6 1 9 4 9 11z" fill="#8FAF8A" />
      {/* seedling */}
      <path d="M190 148 C189 136 190 122 186 108" stroke="#5B7A5B" strokeWidth="2.6" strokeLinecap="round" />
      <path d="M188 132 c -9 -3 -14 -9 -16 -18 9 1 14 8 16 18z" fill="#8FAF8A" />
      <path d="M188 120 c 8 -4 12 -10 13 -19 -9 2 -12 9 -13 19z" fill="#8FAF8A" />
      <ellipse cx="188" cy="150" rx="10" ry="4" fill="#E7E1D3" />
      {/* flowering */}
      <path d="M262 148 C260 132 262 112 256 92" stroke="#5B7A5B" strokeWidth="2.8" strokeLinecap="round" />
      <path d="M260 130 c -10 -3 -16 -10 -18 -20 10 1 16 9 18 20z" fill="#8FAF8A" />
      <path d="M259 114 c 9 -5 13 -12 14 -22 -10 3 -13 11 -14 22z" fill="#8FAF8A" />
      {Array.from({ length: 5 }).map((_, i) => {
        const a = (i * 72 * Math.PI) / 180;
        const cx = 256 + Math.cos(a) * 9;
        const cy = 86 + Math.sin(a) * 9;
        return <ellipse key={i} cx={cx} cy={cy} rx="6.5" ry="5" fill="#D9B892" opacity="0.9" transform={`rotate(${i * 72} ${cx} ${cy})`} />;
      })}
      <circle cx="256" cy="86" r="4" fill="#253328" opacity="0.7" />
      {[70, 186, 258].map((x, i) => (
        <path key={i} d={`M${x - 16} 156 h ${i === 1 ? 32 : 36}`} stroke="#D9B892" strokeWidth="1.6" strokeLinecap="round" strokeDasharray="1 7" />
      ))}
    </svg>
  );
}

export function MountainHeader({ className = "" }: { className?: string }) {
  // Soft watercolour-like mountains and mist for the home header
  return (
    <svg viewBox="0 0 400 120" fill="none" className={className} aria-hidden="true" preserveAspectRatio="xMidYMax slice">
      <path d="M60 92 L130 34 L200 92 Z" fill="#8FAF8A" opacity="0.4" />
      <path d="M150 92 L230 22 L310 92 Z" fill="#5B7A5B" opacity="0.35" />
      <path d="M250 92 L320 44 L390 92 Z" fill="#8FAF8A" opacity="0.45" />
      <path d="M-20 96 C60 84 140 98 220 92 C300 86 360 96 420 92 L420 121 L-20 121 Z" fill="#5B7A5B" opacity="0.5" />
      <path d="M-20 106 C80 96 200 112 300 104 C360 100 400 106 420 104 L420 121 L-20 121 Z" fill="#5B7A5B" opacity="0.65" />
      <circle cx="338" cy="26" r="16" fill="#E7E1D3" opacity="0.9" />
      <path d="M40 60 c 4 -4 8 -4 11 0 M51 60 c 4 -4 8 -4 11 0" stroke="#626B5D" strokeWidth="1.6" strokeLinecap="round" opacity="0.5" />
    </svg>
  );
}

export function LeafLine({ className = "" }: { className?: string }) {
  return (
    <svg viewBox="0 0 200 14" fill="none" className={className} aria-hidden="true">
      <path d="M4 7 H 82" stroke="#C9C2B0" strokeWidth="1.4" strokeLinecap="round" />
      <path d="M118 7 H 196" stroke="#C9C2B0" strokeWidth="1.4" strokeLinecap="round" />
      <path d="M100 3 C96 5 94 8 94 11 C98 10 101 7 100 3z" fill="#8FAF8A" />
      <path d="M100 3 C104 5 106 8 106 11 C102 10 99 7 100 3z" fill="#5B7A5B" opacity="0.7" />
    </svg>
  );
}

export function MiloMark({ className = "" }: { className?: string }) {
  // Milo's identity: an abstract breathing sprout, no mascot face
  return (
    <svg viewBox="0 0 48 48" fill="none" className={className} aria-hidden="true">
      <circle cx="24" cy="24" r="21" fill="#E3EBDD" />
      <path d="M24 34 c 0 -6 0 -9 0 -13" stroke="#5B7A5B" strokeWidth="2.4" strokeLinecap="round" />
      <path d="M24 25 c -6 -1.5 -9 -5 -10 -10 5.5 0.5 9 4 10 10z" fill="#8FAF8A" />
      <path d="M24 21 c 6 -2 9 -6 10 -11 -6.5 1.5 -9 5 -10 11z" fill="#5B7A5B" />
    </svg>
  );
}

export function EmptyLeaves({ className = "" }: { className?: string }) {
  return (
    <svg viewBox="0 0 160 70" fill="none" className={className} aria-hidden="true">
      <path d="M80 56 c 0 -8 0 -12 0 -16" stroke="#5B7A5B" strokeWidth="2" strokeLinecap="round" />
      <path d="M80 44 c -5 -1 -8 -4 -9 -9 5 0 8 3 9 9z" fill="#8FAF8A" />
      <path d="M80 40 c 5 -1.5 8 -5 9 -10 -5.5 1 -8 4.5 -9 10z" fill="#8FAF8A" opacity="0.7" />
      <ellipse cx="80" cy="58" rx="14" ry="3" fill="#E7E1D3" />
      <path d="M30 58 c 6 -10 6 -10 0 0z" stroke="#D9B892" strokeWidth="1.5" strokeLinecap="round" />
      <path d="M28 40 c 4 2 6 5 6 10 -5 -2 -7 -6 -6 -10z" fill="#D9B892" opacity="0.5" />
      <path d="M128 42 c 5 2 7 6 6 11 -5 -2 -7 -6 -6 -11z" fill="#8FAF8A" opacity="0.5" />
    </svg>
  );
}

/** Daily balance sparkline / area chart with gentle green fill. */
export function BalanceAreaChart({
  days,
  riskDate,
  shortfallDate,
  className = "",
}: {
  days: { date: string; balance: number }[];
  riskDate: string | null;
  shortfallDate: string | null;
  className?: string;
}) {
  const W = 300, H = 110;
  if (days.length === 0) return null;
  const vals = days.map((d) => d.balance);
  const max = Math.max(...vals, 1);
  const min = Math.min(...vals, 0);
  const span = max - min || 1;
  const x = (i: number) => (i / (days.length - 1)) * W;
  const y = (v: number) => H - 10 - ((v - min) / span) * (H - 26);
  const pts = days.map((d, i) => `${x(i).toFixed(1)},${y(d.balance).toFixed(1)}`);
  const path = `M${pts.join(" L")}`;
  const zeroY = y(0);
  return (
    <svg viewBox={`0 0 ${W} ${H}`} className={className} preserveAspectRatio="none" aria-hidden="true">
      <defs>
        <linearGradient id="balanceFill" x1="0" y1="0" x2="0" y2="1">
          <stop offset="0%" stopColor="#8FAF8A" stopOpacity="0.35" />
          <stop offset="100%" stopColor="#8FAF8A" stopOpacity="0.05" />
        </linearGradient>
      </defs>
      <line x1="0" y1={zeroY} x2={W} y2={zeroY} stroke="#B85C55" strokeWidth="1" strokeDasharray="3 4" opacity="0.6" />
      <path d={`${path} L${W},${H} L0,${H} Z`} fill="url(#balanceFill)" />
      <path d={path} fill="none" stroke="#5B7A5B" strokeWidth="2" strokeLinejoin="round" strokeLinecap="round" />
      {days.map((d, i) =>
        shortfallDate && d.date >= shortfallDate ? (
          <circle key={d.date} cx={x(i)} cy={y(d.balance)} r="2.6" fill="#B85C55" opacity="0.85" />
        ) : null,
      )}
    </svg>
  );
}
