"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { useEffect, useState, type ReactNode } from "react";
import { HomeIcon, CalendarIcon, MicIcon, ScaleIcon, LedgerIcon, SproutIcon, SettingsIcon } from "./icons";

export const rm = (n: number) => `RM${n.toLocaleString("en-MY", { minimumFractionDigits: 2, maximumFractionDigits: 2 })}`;

export function Card({
  children,
  className = "",
  delay = 0,
}: {
  children: ReactNode;
  className?: string;
  delay?: number;
}) {
  const [shown, setShown] = useState(false);
  useEffect(() => {
    const t = setTimeout(() => setShown(true), delay);
    return () => clearTimeout(t);
  }, [delay]);
  return (
    <div
      className={`rounded-[18px] bg-card shadow-card transition-all duration-500 ${
        shown ? "opacity-100 translate-y-0" : "opacity-0 translate-y-2"
      } ${className}`}
    >
      {children}
    </div>
  );
}

export function Pill({
  children,
  tone = "sage",
  className = "",
}: {
  children: ReactNode;
  tone?: "sage" | "sand" | "warn" | "risk" | "muted";
  className?: string;
}) {
  const tones = {
    sage: "bg-sage-soft text-forest",
    sand: "bg-[#f2ecdd] text-warn",
    warn: "bg-[#f2e7dd] text-warn",
    risk: "bg-[#f3e0dd] text-risk",
    muted: "bg-sand/70 text-ink-soft",
  }[tone];
  return (
    <span className={`inline-flex items-center gap-1 rounded-full px-2.5 py-0.5 text-[11.5px] font-medium ${tones} ${className}`}>
      {children}
    </span>
  );
}

export function Button({
  children,
  onClick,
  variant = "primary",
  className = "",
  type = "button",
  disabled,
}: {
  children: ReactNode;
  onClick?: () => void;
  variant?: "primary" | "soft" | "ghost" | "danger";
  className?: string;
  type?: "button" | "submit";
  disabled?: boolean;
}) {
  const styles = {
    primary: "bg-forest text-cream hover:bg-forest-deep shadow-card",
    soft: "bg-sage-soft text-forest hover:bg-[#d8e3d0]",
    ghost: "bg-transparent text-ink-soft hover:text-ink hover:bg-sand/50",
    danger: "bg-transparent text-risk hover:bg-[#f3e0dd]",
  }[variant];
  return (
    <button
      type={type}
      onClick={onClick}
      disabled={disabled}
      className={`inline-flex items-center justify-center gap-2 rounded-full px-5 py-2.5 text-[14.5px] font-semibold transition-all duration-200 active:scale-[0.98] disabled:opacity-50 disabled:active:scale-100 ${styles} ${className}`}
    >
      {children}
    </button>
  );
}

export function ProgressBar({ value, tone = "forest", className = "" }: { value: number; tone?: "forest" | "clay" | "warn" | "risk"; className?: string }) {
  const tones = { forest: "bg-forest", clay: "bg-clay", warn: "bg-warn", risk: "bg-risk" }[tone];
  return (
    <div className={`h-2 w-full overflow-hidden rounded-full bg-sand/80 ${className}`}>
      <div className={`h-full rounded-full ${tones} transition-all duration-700 ease-out`} style={{ width: `${Math.min(100, Math.max(0, value))}%` }} />
    </div>
  );
}

export function PageTitle({ title, back = true }: { title: string; back?: boolean }) {
  return (
    <div className="mt-2 flex items-center gap-3">
      {back && (
        <Link
          href="/"
          aria-label="Back"
          className="flex h-9 w-9 items-center justify-center rounded-full bg-card text-ink-soft shadow-card transition-transform active:scale-95"
        >
          <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.6" strokeLinecap="round" strokeLinejoin="round">
            <path d="m15 5-7 7 7 7" />
          </svg>
        </Link>
      )}
      <h1 className="font-journal flex-1 text-center text-[22px] font-semibold text-ink">{title}</h1>
      <span className="h-9 w-9" />
    </div>
  );
}

export function Loading({ label = "Loading…" }: { label?: string }) {
  return (
    <div className="flex flex-col items-center justify-center py-24 gap-3">
      <SproutIcon size={30} className="text-sage animate-breathe" />
      <p className="text-[13px] text-ink-soft">{label}</p>
    </div>
  );
}

export function ErrorNote({ message, onRetry }: { message: string; onRetry?: () => void }) {
  return (
    <Card className="mt-6 p-5 text-center">
      <p className="text-[14px] font-medium text-risk">{message}</p>
      {onRetry && (
        <Button variant="soft" className="mt-3" onClick={onRetry}>
          Try again
        </Button>
      )}
    </Card>
  );
}

export function PreviewBanner() {
  return (
    <div className="mx-4 mb-1 rounded-xl bg-sand/60 px-3.5 py-2 text-center text-[11.5px] leading-snug text-warn">
      Preview mode — sample data. Set <code className="font-mono">NEXT_PUBLIC_SUPABASE_*</code> and sign in to use the real backend.
    </div>
  );
}

// ── Bottom navigation ───────────────────────────────────────────

const NAV = [
  { href: "/", label: "Home", Icon: HomeIcon },
  { href: "/planner", label: "Planner", Icon: CalendarIcon },
  { href: "/milo", label: "Milo", Icon: MicIcon, center: true },
  { href: "/what-if", label: "What-if", Icon: ScaleIcon },
  { href: "/records", label: "Records", Icon: LedgerIcon },
];

export function BottomNav() {
  const pathname = usePathname();
  return (
    <nav className="pb-safe fixed inset-x-0 bottom-0 z-40 border-t border-line/80 bg-card/95 backdrop-blur-sm">
      <div className="mx-auto grid max-w-md grid-cols-5 px-2 pt-1.5">
        {NAV.map(({ href, label, Icon, center }) => {
          if (center) {
            const active = pathname === href;
            return (
              <Link key={href} href={href} aria-label={label} className="relative -mt-6 flex flex-col items-center justify-self-center">
                <span
                  className={`flex h-14 w-14 items-center justify-center rounded-full shadow-lift ring-4 ring-card transition-all duration-300 ${
                    active ? "bg-forest scale-105" : "bg-forest"
                  }`}
                >
                  <MicIcon size={24} className="text-cream" />
                </span>
                <span className={`mt-1 text-[10.5px] font-medium ${active ? "text-forest" : "text-ink-soft"}`}>{label}</span>
              </Link>
            );
          }
          return (
            <Link
              key={href}
              href={href}
              className={`flex flex-col items-center gap-0.5 rounded-xl py-1.5 transition-colors ${
                pathname === href ? "text-forest" : "text-ink-soft hover:text-ink"
              }`}
            >
              <Icon size={21} />
              <span className={`text-[10.5px] ${pathname === href ? "font-semibold" : "font-medium"}`}>{label}</span>
              <span className={`h-0.5 w-4 rounded-full transition-all duration-300 ${pathname === href ? "bg-forest" : "opacity-0"}`} />
            </Link>
          );
        })}
      </div>
    </nav>
  );
}

export function AppHeader({ right }: { right?: ReactNode }) {
  return (
    <div className="flex items-center justify-between px-5 pt-safe pt-4">
      <Link href="/" className="flex items-center gap-2">
        <SproutIcon size={20} className="text-forest" />
        <span className="font-journal text-[16px] font-semibold text-ink">CukupAI</span>
      </Link>
      <div className="flex items-center gap-1.5">
        {right ?? (
          <Link
            href="/settings"
            aria-label="Settings"
            className="flex h-9 w-9 items-center justify-center rounded-full bg-card text-ink-soft shadow-card transition-transform active:scale-95"
          >
            <SettingsIcon size={18} />
          </Link>
        )}
      </div>
    </div>
  );
}
