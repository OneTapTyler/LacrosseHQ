import { THEMES, type ThemeKey } from "@/lib/themes";

// A tiny version of a league page, drawn with the same styles as the real thing.
function Preview({ look, color, accent }: { look: ThemeKey; color: string; accent: string }) {
  return (
    <div data-lt={look} aria-hidden="true" className="h-36 overflow-hidden rounded-lg text-[0px]" style={{ "--lc": color, "--la": accent } as React.CSSProperties}>
      <div className="lt-header h-10 px-2.5 flex items-center gap-2">
        <span className="size-5 rounded bg-white/90" />
        <span className="h-2.5 w-20 rounded-full bg-white/85" />
      </div>
      <div className="h-1" style={{ background: accent }} />
      <main className="p-2.5 grid grid-cols-[1.4fr_1fr] gap-2">
        <div className="lt-card lt-stats border p-2 space-y-1.5">
          <div className="lt-th h-2 w-12 rounded-full bg-current opacity-60" />
          {[0, 1, 2].map((i) => (
            <div key={i} className="flex items-center justify-between">
              <span className="h-1.5 w-14 rounded-full bg-current opacity-40" />
              <span className="lt-num text-[10px] font-black leading-none">.4{5 - i}{i + 2}</span>
            </div>
          ))}
        </div>
        <div className="lt-card border p-2 space-y-1.5">
          <div className="h-2 w-10 rounded-full bg-current opacity-60" />
          <div className="h-1.5 w-full rounded-full bg-current opacity-25" />
          <div className="h-1.5 w-4/5 rounded-full bg-current opacity-25" />
          <div className="h-1.5 w-3/5 rounded-full bg-current opacity-25" />
        </div>
      </main>
    </div>
  );
}

export default function LookPicker({ value = "classic", color = "#1f4fbf", accent = "#e8243c", dark }: { value?: string; color?: string; accent?: string; dark?: boolean }) {
  return (
    <fieldset>
      <legend className={`text-sm font-semibold ${dark ? "text-white/70" : "text-ink/70"}`}>Pick how your league&apos;s site looks</legend>
      <div className="mt-2 grid gap-3 sm:grid-cols-2">
        {THEMES.map((t) => (
          <label key={t.key} className="cursor-pointer">
            <input type="radio" name="theme" value={t.key} defaultChecked={t.key === value} className="peer sr-only" />
            <span className={`block rounded-2xl p-2 ring-2 peer-checked:ring-gold peer-focus-visible:ring-royal ${dark ? "ring-white/15 bg-white/5" : "ring-ink/10 bg-chalk"}`}>
              <Preview look={t.key} color={color} accent={accent} />
              <span className="mt-2 block px-1 font-bold">{t.name}{t.key === "classic" && <span className={`ml-2 text-xs font-semibold ${dark ? "text-white/50" : "text-ink/50"}`}>Default</span>}</span>
              <span className={`block px-1 pb-1 text-sm ${dark ? "text-white/60" : "text-ink/60"}`}>{t.blurb}</span>
            </span>
          </label>
        ))}
      </div>
    </fieldset>
  );
}
