// Web copy of mobile PageHeader + FadedImage: a 200px banner with an
// illustration on the right fading into the page colour, and a left
// gradient so the title stays readable.
export function PageHeader({ title, subtitle, src, alt }: { title: string; subtitle?: string; src: string; alt: string }) {
  return (
    <div className="relative -mx-5 mb-[-8px] h-[200px]">
      <div className="absolute right-[-20px] top-0 h-[200px] w-[280px] overflow-hidden">
        <img src={src} alt={alt} className="absolute inset-0 h-full w-full object-cover" />
        <div
          aria-hidden
          className="pointer-events-none absolute inset-0"
          style={{
            background:
              "radial-gradient(ellipse 50% 50% at 50% 50%, transparent 0%, transparent 40%, rgba(247,241,231,0.75) 82%, #F7F1E7 100%)",
          }}
        />
      </div>
      <div
        aria-hidden
        className="pointer-events-none absolute left-0 top-0 h-full w-[55%]"
        style={{ background: "linear-gradient(to right, #F7F1E7 0%, rgba(247,241,231,0) 100%)" }}
      />
      <div className="absolute left-5 top-6 w-[200px]">
        <h1 className="font-sans text-[30px] font-extrabold tracking-tight text-ink">{title}</h1>
        {subtitle && <p className="mt-1 text-[13px] leading-[19px] text-ink-soft">{subtitle}</p>}
      </div>
    </div>
  );
}
