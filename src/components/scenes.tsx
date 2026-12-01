// Per-page scene illustrations (original flat-style scenes).
// Separate file so they can be exported as standalone SVG assets later.

export function HomeScene({ className = "" }: { className?: string }) {
  // Balcony reading scene: person with a book, plants, warm sky
  return (
    <svg viewBox="0 0 360 150" fill="none" className={className} aria-hidden="true" preserveAspectRatio="xMidYMid slice">
      <rect width="360" height="150" fill="#EFE9D8" />
      <circle cx="310" cy="34" r="22" fill="#E7CFA0" opacity="0.6" />
      <rect x="0" y="96" width="360" height="54" fill="#E3EBDD" />
      <rect x="0" y="104" width="360" height="6" rx="3" fill="#D9B892" />
      {[30, 90, 150, 210, 270, 330].map((x) => (
        <rect key={x} x={x} y="110" width="5" height="40" fill="#D9B892" opacity="0.8" />
      ))}
      <rect x="250" y="58" width="46" height="46" rx="4" fill="#F7F4EC" />
      <rect x="300" y="70" width="40" height="34" rx="4" fill="#F7F4EC" opacity="0.9" />
      {[256, 268, 280, 292, 306, 318, 330].map((x, i) => (
        <rect key={i} x={x} y={i < 4 ? 64 : 76} width="7" height="9" rx="1.5" fill="#8FAF8A" opacity="0.5" />
      ))}
      <circle cx="120" cy="66" r="13" fill="#E8C39E" />
      <path d="M107 60 c 4 -10 22 -10 26 0 c -4 -4 -22 -4 -26 0z" fill="#3E3327" />
      <path d="M104 88 c 0 -14 10 -20 16 -20 s 16 6 16 20 z" fill="#5B7A5B" />
      <path d="M128 76 L146 70 L150 76 L132 82 Z" fill="#FFFCF6" />
      <path d="M128 76 L146 70" stroke="#253328" strokeWidth="1.2" />
      <path d="M36 104 c 0 -14 0 -20 0 -26" stroke="#4A664A" strokeWidth="3" strokeLinecap="round" />
      <path d="M36 84 c -10 -2 -15 -8 -17 -18 10 0 16 6 17 18z" fill="#5B7A5B" />
      <path d="M37 78 c 9 -3 14 -9 16 -19 -10 1 -15 8 -16 19z" fill="#8FAF8A" />
      <path d="M28 104 h 16 l -2 14 h -12 z" fill="#D9B892" />
    </svg>
  );
}

export function PlannerScene({ className = "" }: { className?: string }) {
  // Calendar with circled date, backpack, plant, mug
  return (
    <svg viewBox="0 0 360 130" fill="none" className={className} aria-hidden="true" preserveAspectRatio="xMidYMid slice">
      <rect width="360" height="130" fill="#EFE9D8" />
      <circle cx="52" cy="26" r="18" fill="#E7CFA0" opacity="0.5" />
      <rect x="60" y="34" width="104" height="80" rx="10" fill="#FFFCF6" stroke="#253328" strokeWidth="2" />
      <rect x="60" y="34" width="104" height="24" rx="10" fill="#5B7A5B" />
      <text x="112" y="52" textAnchor="middle" fill="#F7F4EC" fontSize="15" fontWeight="700">DEC</text>
      <circle cx="138" cy="82" r="10" fill="none" stroke="#B85C55" strokeWidth="2.4" />
      <rect x="196" y="52" width="58" height="66" rx="18" fill="#5B7A5B" />
      <rect x="204" y="72" width="42" height="26" rx="10" fill="#4A664A" />
      <rect x="214" y="40" width="22" height="18" rx="8" fill="none" stroke="#4A664A" strokeWidth="5" />
      <path d="M282 118 c 0 -18 0 -26 0 -34" stroke="#4A664A" strokeWidth="3.4" strokeLinecap="round" />
      <path d="M282 92 c -12 -2 -18 -10 -20 -22 12 0 19 8 20 22z" fill="#5B7A5B" />
      <path d="M283 84 c 11 -4 17 -11 19 -24 -12 1 -18 10 -19 24z" fill="#8FAF8A" />
      <path d="M270 118 h 24 l -3 10 h -18 z" fill="#D9B892" />
      <rect x="316" y="94" width="22" height="26" rx="6" fill="#E7E1D3" />
      <path d="M338 100 c 8 2 8 12 0 14" stroke="#E7E1D3" strokeWidth="4" fill="none" />
      <rect x="0" y="118" width="360" height="12" fill="#E3EBDD" />
    </svg>
  );
}

export function MiloScene({ className = "" }: { className?: string }) {
  // Desk microphone with plants and coins
  return (
    <svg viewBox="0 0 360 130" fill="none" className={className} aria-hidden="true" preserveAspectRatio="xMidYMid slice">
      <rect width="360" height="130" fill="#EFE9D8" />
      <rect x="0" y="92" width="360" height="38" fill="#E3EBDD" />
      <rect x="270" y="18" width="70" height="62" rx="8" fill="#E7CFA0" opacity="0.5" />
      <rect x="278" y="26" width="54" height="46" rx="5" fill="#F7F4EC" opacity="0.7" />
      <ellipse cx="180" cy="52" rx="17" ry="24" fill="#D9B892" />
      <ellipse cx="180" cy="52" rx="10" ry="16" fill="#E7E1D3" />
      <path d="M170 56 a 10 10 0 0 0 20 0" stroke="#8FAF8A" strokeWidth="3" fill="none" />
      <rect x="176" y="76" width="8" height="18" fill="#A9825C" />
      <ellipse cx="180" cy="98" rx="18" ry="5" fill="#A9825C" />
      <path d="M96 92 c 0 -16 0 -22 0 -30" stroke="#4A664A" strokeWidth="3" strokeLinecap="round" />
      <path d="M96 66 c -11 -2 -16 -9 -18 -20 11 0 17 7 18 20z" fill="#5B7A5B" />
      <path d="M97 58 c 10 -4 15 -10 17 -21 -11 1 -16 9 -17 21z" fill="#8FAF8A" />
      <path d="M84 92 h 24 l -3 12 h -18 z" fill="#FFFCF6" stroke="#E6E1D4" />
      <ellipse cx="132" cy="102" rx="12" ry="5" fill="#E7CFA0" />
      <ellipse cx="132" cy="96" rx="12" ry="5" fill="#E7CFA0" stroke="#C9A45F" />
      <ellipse cx="150" cy="104" rx="10" ry="4" fill="#E7CFA0" stroke="#C9A45F" />
      <path d="M240 92 c 0 -10 0 -14 0 -20" stroke="#4A664A" strokeWidth="2.6" strokeLinecap="round" />
      <ellipse cx="235" cy="66" rx="7" ry="10" fill="#8FAF8A" />
      <ellipse cx="247" cy="70" rx="6" ry="9" fill="#5B7A5B" opacity="0.85" />
    </svg>
  );
}

export function WhatIfScene({ className = "" }: { className?: string }) {
  // Two signposts: On Time vs Delayed
  return (
    <svg viewBox="0 0 360 130" fill="none" className={className} aria-hidden="true" preserveAspectRatio="xMidYMid slice">
      <rect width="360" height="130" fill="#EFE9D8" />
      <circle cx="60" cy="28" r="16" fill="#E7CFA0" opacity="0.55" />
      <path d="M0 108 C 90 96 270 96 360 108 L360 130 L0 130 Z" fill="#E3EBDD" />
      <ellipse cx="34" cy="76" rx="16" ry="20" fill="#8FAF8A" />
      <rect x="31" y="92" width="6" height="16" fill="#A9825C" />
      <ellipse cx="322" cy="70" rx="17" ry="21" fill="#5B7A5B" />
      <rect x="319" y="88" width="6" height="20" fill="#A9825C" />
      <rect x="116" y="52" width="6" height="52" fill="#A9825C" />
      <rect x="76" y="38" width="86" height="30" rx="8" fill="#8FAF8A" />
      <text x="119" y="58" textAnchor="middle" fill="#253328" fontSize="13" fontWeight="700">On Time ✓</text>
      <rect x="238" y="46" width="6" height="58" fill="#A9825C" />
      <rect x="198" y="26" width="86" height="30" rx="8" fill="#D9A099" />
      <text x="241" y="46" textAnchor="middle" fill="#7C3A33" fontSize="13" fontWeight="700">Delayed ✗</text>
      <ellipse cx="180" cy="112" rx="14" ry="7" fill="#D9B892" opacity="0.7" />
      <ellipse cx="290" cy="116" rx="10" ry="5" fill="#D9B892" opacity="0.6" />
    </svg>
  );
}

export function RecordsScene({ className = "" }: { className?: string }) {
  // Journal, wallet, coins
  return (
    <svg viewBox="0 0 360 120" fill="none" className={className} aria-hidden="true" preserveAspectRatio="xMidYMid slice">
      <rect width="360" height="120" fill="#EFE9D8" />
      <circle cx="318" cy="24" r="16" fill="#E7CFA0" opacity="0.55" />
      <g transform="rotate(-6 120 80)">
        <rect x="70" y="46" width="104" height="60" rx="10" fill="#FFFCF6" stroke="#253328" strokeWidth="2" />
        <line x1="82" y1="58" x2="162" y2="58" stroke="#8FAF8A" strokeWidth="2.4" strokeLinecap="round" opacity="0.7" />
        <line x1="82" y1="70" x2="162" y2="70" stroke="#8FAF8A" strokeWidth="2.4" strokeLinecap="round" opacity="0.7" />
        <line x1="82" y1="82" x2="162" y2="82" stroke="#8FAF8A" strokeWidth="2.4" strokeLinecap="round" opacity="0.7" />
        <circle cx="88" cy="58" r="3" fill="#5B7A5B" />
        <circle cx="88" cy="70" r="3" fill="#D9B892" />
      </g>
      <rect x="196" y="58" width="70" height="48" rx="12" fill="#5B7A5B" />
      <rect x="206" y="72" width="34" height="20" rx="7" fill="#E7E1D3" />
      <circle cx="223" cy="82" r="6" fill="#D9B892" />
      <ellipse cx="288" cy="102" rx="13" ry="5" fill="#E7CFA0" />
      <ellipse cx="288" cy="95" rx="13" ry="5" fill="#E7CFA0" stroke="#C9A45F" />
      <ellipse cx="306" cy="104" rx="10" ry="4" fill="#E7CFA0" stroke="#C9A45F" />
      <path d="M14 24 c 8 2 12 8 12 17 -9 -2 -12 -8 -12 -17z" fill="#8FAF8A" />
      <path d="M34 18 c 7 3 9 9 8 17 -7 -3 -9 -10 -8 -17z" fill="#5B7A5B" opacity="0.8" />
    </svg>
  );
}
