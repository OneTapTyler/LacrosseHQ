"use client";
import { useState } from "react";
import { useRouter } from "next/navigation";
import { SANCTIONS } from "@/lib/sanctions";

const KINDS = [["", "All"], ["league", "Leagues"], ["tournament", "Tournaments"], ["pickup", "Pickup"]] as const;

// One search bar: five digits searches by zip and distance, anything else searches by league name or town.
export default function Finder({ initial, showFilters = true }: { initial: { mode: string; zip: string; q: string; miles: number; kind: string; sanction: string }; showFilters?: boolean }) {
  const [text, setText] = useState(initial.mode === "name" ? initial.q : initial.zip);
  const [miles, setMiles] = useState(initial.miles);
  const [kind, setKind] = useState(initial.kind);
  const [sanction, setSanction] = useState(initial.sanction);
  // Only a full five-digit number is a zip code. Anything shorter ("215") or with letters is a league name search.
  const isZip = /^\d{5}$/.test(text.trim());
  const fill = `${((miles - 5) / (150 - 5)) * 100}%`;
  const router = useRouter();
  const [locating, setLocating] = useState(false);
  const [locError, setLocError] = useState<string | null>(null);

  // Re-run whatever is on screen (near you, zip, GPS or name search) with the new distance or filter
  function apply(next: { miles?: number; kind?: string; sanction?: string }) {
    const p = new URLSearchParams(window.location.search);
    p.set("miles", String(next.miles ?? miles));
    const k = next.kind ?? kind;
    if (k) p.set("kind", k); else p.delete("kind");
    const sn = next.sanction ?? sanction;
    if (sn) p.set("sanction", sn); else p.delete("sanction");
    router.push(`/?${p}#results`, { scroll: false });
  }

  function findNearMe() {
    setLocError(null);
    if (!("geolocation" in navigator)) { setLocError("This browser can't share your location. Type your zip code instead."); return; }
    setLocating(true);
    navigator.geolocation.getCurrentPosition(
      (pos) => {
        const p = new URLSearchParams({ mode: "near", lat: pos.coords.latitude.toFixed(4), lng: pos.coords.longitude.toFixed(4), miles: String(miles), kind });
        router.push(`/?${p}#results`); setLocating(false);
      },
      () => { setLocating(false); setLocError("Location is turned off for this site. Type your zip code instead, or allow location in your browser settings."); },
      { enableHighAccuracy: false, timeout: 10000, maximumAge: 600000 },
    );
  }

  return (
    <form action="/#results" className="w-full max-w-3xl mx-auto">
      <input type="hidden" name="mode" value={isZip ? "zip" : "name"} />
      <input type="hidden" name={isZip ? "zip" : "q"} value={text.trim()} />
      <input type="hidden" name="kind" value={kind} />
      {sanction && <input type="hidden" name="sanction" value={sanction} />}
      <div className="flex items-center gap-1 sm:gap-2 rounded-full bg-white p-1.5 sm:p-2 pl-3.5 sm:pl-6 shadow-[0_0_0_6px_rgba(255,255,255,.06),0_30px_80px_-20px_rgba(22,54,214,.8)]">
        <svg className="size-5 sm:size-6 shrink-0 text-royal" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.2" aria-hidden="true"><path d="M12 21s-7-6.2-7-11.5A7 7 0 0 1 19 9.5C19 14.8 12 21 12 21Z" /><circle cx="12" cy="9.5" r="2.5" /></svg>
        <label htmlFor="find-text" className="sr-only">Zip code or league name</label>
        <input id="find-text" value={text} onChange={(e) => setText(e.target.value)} required autoComplete="off"
          placeholder="Enter your zip code or a league name"
          className="min-w-0 flex-1 bg-transparent py-3 text-lg sm:text-xl font-semibold text-night placeholder:text-night/45 placeholder:text-[13px] placeholder:font-medium min-[420px]:placeholder:text-base sm:placeholder:text-xl sm:placeholder:font-semibold outline-none" />
        <button className="shrink-0 rounded-full bg-gold px-3.5 sm:px-8 py-3.5 sm:py-4 font-display font-black italic uppercase text-lg sm:text-xl tracking-wide text-white hover:bg-[#ff4357] active:scale-[.98] transition">
          <span className="hidden sm:inline">Find my league</span><span className="sm:hidden">Find</span>
        </button>
      </div>

      <div className="mt-4 flex flex-col items-center gap-2">
        <button type="button" onClick={findNearMe} disabled={locating}
          className="inline-flex items-center gap-2 rounded-full border border-white/25 px-5 py-2.5 text-sm font-bold text-white hover:border-gold hover:text-gold disabled:opacity-60">
          <svg className="size-4" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.4" aria-hidden="true"><circle cx="12" cy="12" r="3" /><path d="M12 2v3M12 19v3M2 12h3M19 12h3" /><circle cx="12" cy="12" r="7" /></svg>
          {locating ? "Finding you..." : "Use my location"}
        </button>
        {locError && <p role="status" className="text-sm font-semibold text-gold">{locError}</p>}
      </div>

      {showFilters && <div className="mt-5 flex flex-col items-center gap-3">
        <div className="flex flex-wrap justify-center gap-2" aria-label="Show">
          {KINDS.map(([v, label]) => (
            <button key={v} type="button" aria-pressed={kind === v} onClick={() => { setKind(v); apply({ kind: v }); }}
              className={`rounded-full px-4 py-1.5 text-sm font-semibold border transition-colors ${kind === v ? "bg-white text-night border-white" : "border-white/20 text-white/70 hover:border-white/50 hover:text-white"}`}>{label}</button>
          ))}
        </div>
        <div className="flex flex-wrap items-center justify-center gap-3">
          <div className="flex shrink-0 items-center gap-3 rounded-full border border-white/15 bg-white/[.04] py-1.5 pl-4 pr-3">
            <label htmlFor="miles" className="text-xs font-bold uppercase tracking-wider text-white/55 whitespace-nowrap">Within</label>
            <input id="miles" name="miles" type="range" min={5} max={150} step={5} value={miles}
              onPointerUp={(e) => apply({ miles: Number((e.target as HTMLInputElement).value) })}
              onKeyUp={(e) => { if (["ArrowLeft", "ArrowRight", "ArrowUp", "ArrowDown", "Home", "End", "PageUp", "PageDown"].includes(e.key)) apply({ miles: Number((e.target as HTMLInputElement).value) }); }}
              onChange={(e) => setMiles(Number(e.target.value))} className="range range-dark w-28 sm:w-36" style={{ ["--fill" as string]: fill }} />
            <span className="font-display font-black italic text-lg gold-metal tabular-nums whitespace-nowrap w-16 pr-1 overflow-visible">{miles} mi</span>
          </div>
          <label className="flex shrink-0 items-center gap-2 rounded-full border border-white/15 bg-white/[.04] py-1 pl-4 pr-1">
            <span className="text-xs font-bold uppercase tracking-wider text-white/55 whitespace-nowrap">Sanctioned by</span>
            <select value={sanction} onChange={(e) => { setSanction(e.target.value); apply({ sanction: e.target.value }); }}
              className="rounded-full bg-transparent py-1.5 pl-2 pr-7 text-sm font-semibold text-white outline-none [&>option]:text-night">
              <option value="">Any</option>
              {SANCTIONS.filter((s) => s !== "Other").map((s) => <option key={s} value={s}>{s}</option>)}
            </select>
          </label>
        </div>
      </div>}
    </form>
  );
}
