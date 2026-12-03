// Web copy of mobile SegTabs: a glass pill container with fully rounded
// options; the selected option gets the dark "night" background with
// cream text, matching the mobile app's segmented tabs and switches.
export function SegTabs<T extends string>({
  tabs,
  value,
  onChange,
  size = "md",
}: {
  tabs: { key: T; label: string }[];
  value: T;
  onChange: (k: T) => void;
  size?: "md" | "sm";
}) {
  return (
    <div
      role="tablist"
      className={`glass flex w-full gap-1 rounded-full p-1 ${size === "md" ? "h-[46px]" : "h-[38px]"}`}
    >
      {tabs.map((t) => {
        const selected = t.key === value;
        return (
          <button
            key={t.key}
            type="button"
            role="tab"
            aria-selected={selected}
            onClick={() => onChange(t.key)}
            className={`flex-1 rounded-full text-[13px] transition-all ${
              selected ? "bg-night font-bold text-[#FFFBF5]" : "font-semibold text-ink-soft"
            }`}
          >
            {t.label}
          </button>
        );
      })}
    </div>
  );
}
