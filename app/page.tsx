import { Suspense } from "react";
import Link from "next/link";
import { headers } from "next/headers";
import { supabaseServer } from "@/lib/supabase";
import { lookupZip, placeFromCoords } from "@/lib/geo";
import Finder from "./components/Finder";
import StadiumLights from "./components/StadiumLights";
import FieldArt from "./components/FieldArt";
import { Crest } from "./components/Logo";
import ResultCard, { type SearchResult } from "./components/ResultCard";
import LiveGames from "./components/LiveGames";
import Spotlight from "./components/Spotlight";

/**
 * Right under the search: start a league (the big box) or a tournament (the small one).
 * On phones both are slim bars stacked one over the other; from tablets up they sit side by side, 75/25.
 */
function CreateLeague() {
  return (
    <div className="mx-auto mt-8 sm:mt-10 grid w-full max-w-3xl gap-3 sm:gap-4 text-left sm:grid-cols-[3fr_1fr]">
      <Link href="/leagues/new" className="group relative overflow-hidden rounded-2xl sm:rounded-3xl text-white shadow-[0_20px_60px_-30px_rgba(232,36,60,.55)]">
        <span aria-hidden="true" className="absolute inset-0 bg-gradient-to-br from-[#ff6b7c] via-[#e8243c] to-[#9e0f24]" />
        <Crest height={200} className="pointer-events-none absolute -right-8 -top-10 hidden sm:block h-[200px] w-auto rotate-12 opacity-20 transition-opacity group-hover:opacity-30" />
        <span className="relative flex h-full items-center justify-between gap-4 px-5 py-4 sm:flex-col sm:items-start sm:gap-5 sm:p-7">
          <span className="min-w-0">
            <span className="block text-[11px] sm:text-xs font-black uppercase tracking-[.2em] text-white/75">Run a league?</span>
            <span className="mt-0.5 sm:mt-1 block font-display font-black italic uppercase text-2xl sm:text-5xl leading-[.9]">Create a League</span>
            <span className="mt-2 hidden sm:block text-white/85 max-w-md">Your own league page in your colors. Schedules, standings, a live game sheet and every player&apos;s stats, all in one place.</span>
          </span>
          <span className="inline-flex shrink-0 items-center gap-2 rounded-full bg-night px-4 py-2.5 sm:px-6 sm:py-3.5 font-display font-black italic uppercase text-sm sm:text-lg tracking-wide text-white transition-colors group-hover:bg-royal">
            <span className="hidden sm:inline">Get started</span><span className="sm:hidden">Start</span> <span aria-hidden="true">→</span>
          </span>
        </span>
      </Link>
      <div className="relative flex items-center justify-between gap-3 overflow-hidden rounded-2xl sm:rounded-3xl border border-white/15 bg-white/[.06] px-5 py-3.5 backdrop-blur sm:flex-col sm:items-stretch sm:gap-4 sm:p-5">
        <span aria-hidden="true" className="absolute inset-x-0 top-0 h-1 bg-gradient-to-r from-cardinal to-gold" />
        <span className="min-w-0">
          <span className="block text-[11px] sm:text-xs font-black uppercase tracking-[.2em] text-gold">Tournaments</span>
          <span className="mt-0.5 sm:mt-1 block font-display font-black italic uppercase text-lg sm:text-2xl leading-[.95]">Create or find one</span>
        </span>
        <span className="flex shrink-0 gap-2 sm:flex-col">
          <Link href="/?kind=tournament#find" className="rounded-full bg-white px-3.5 py-2 sm:px-4 sm:py-2.5 text-center text-sm font-bold text-night hover:bg-gold hover:text-white">Find</Link>
          <Link href="/leagues/new?kind=tournament" className="rounded-full border border-white/30 px-3.5 py-2 sm:px-4 sm:py-2.5 text-center text-sm font-bold hover:border-gold hover:text-gold">Create</Link>
        </span>
      </div>
    </div>
  );
}

type SP = Promise<{ mode?: string; zip?: string; q?: string; miles?: string; kind?: string; lat?: string; lng?: string; sanction?: string }>;

async function FinderBox({ searchParams }: { searchParams: SP }) {
  const p = await searchParams;
  // Keep the first screen clean: distance and filters only show once someone has searched
  const searched = Boolean(p.zip || p.q || p.lat || p.kind || p.sanction);
  return <Finder showFilters={searched} initial={{ mode: p.mode ?? "zip", zip: p.zip ?? "", q: p.q ?? "", miles: Number(p.miles) || 25, kind: p.kind ?? "", sanction: p.sanction ?? "" }} />;
}

async function Results({ searchParams }: { searchParams: SP }) {
  const { mode = "zip", zip, q, miles = "25", kind, lat, lng, sanction } = await searchParams;
  const byName = mode === "name";
  const near = mode === "near";
  if (near ? !lat || !lng : byName ? !q : !zip) return <NearYou kind={kind} miles={Number(miles) || 25} sanction={sanction} />;
  let place: ReturnType<typeof lookupZip> = null;
  if (near) {
    place = placeFromCoords(Number(lat), Number(lng));
    if (!place) return <Empty title="We couldn't read your location." body="Type your zip code instead." />;
  } else if (!byName) {
    place = lookupZip(zip!);
    if (!place) return <Empty title={`We couldn't find zip code ${zip}.`} body="Check the five digits and search again." />;
  }
  const supabase = await supabaseServer();
  const { data, error } = await supabase.rpc("search_leagues", {
    lat: place?.latitude ?? null, lng: place?.longitude ?? null,
    max_miles: Number(miles) || 25, q: byName ? q : null, kinds: kind ? [kind] : null, sanction: sanction || null,
  });
  if (error) return <Empty title="Search isn't working right now." body="Try again in a minute." />;
  const results = (data ?? []) as SearchResult[];
  const where = byName ? `matching "${q}"` : `within ${miles} miles of ${place!.city}${place!.state ? `, ${place!.state}` : ""}`;
  if (!results.length) return <Empty title={`No Lacrosse HQ leagues ${where} yet.`} body={byName ? "Check the spelling, or search by zip code instead." : "Slide the distance further, or bring your own league onto Lacrosse HQ."} cta />;
  return (
    <div>
      <h2 className="font-display font-extrabold text-4xl text-white">{results.length} {results.length === 1 ? "league" : "leagues"} {where}</h2>
      <div className="mt-6 grid gap-4">{results.map((r) => <ResultCard key={r.id} r={r} />)}</div>
    </div>
  );
}

// With no search typed in, show what's near the visitor using the location
// Vercel works out from their connection (city level, no permission prompt).
async function NearYou({ kind, miles, sanction }: { kind?: string; miles: number; sanction?: string }) {
  const h = await headers();
  const lat = Number(h.get("x-vercel-ip-latitude")); const lng = Number(h.get("x-vercel-ip-longitude"));
  if (!h.get("x-vercel-ip-latitude") || !Number.isFinite(lat) || !Number.isFinite(lng)) return null;
  const headerCity = h.get("x-vercel-ip-city");
  const guess = placeFromCoords(lat, lng);
  const city = headerCity ? decodeURIComponent(headerCity) : guess?.city;
  const state = h.get("x-vercel-ip-country-region") || guess?.state;
  const supabase = await supabaseServer();
  const search = (miles: number) => supabase.rpc("search_leagues", { lat, lng, max_miles: miles, q: null, kinds: kind ? [kind] : null, sanction: sanction || null });
  let wide = false;
  let { data } = await search(miles);
  if (!data?.length) { wide = true; ({ data } = await search(250)); }
  const results = ((data ?? []) as SearchResult[]).slice(0, 4);
  if (!results.length) return null;
  const all = `/?mode=near&lat=${lat.toFixed(4)}&lng=${lng.toFixed(4)}&miles=${wide ? 150 : miles}#results`;
  return (
    <div>
      <div className="flex flex-wrap items-end justify-between gap-3">
        <div>
          <p className="text-sm font-bold uppercase tracking-[.2em] text-gold">{wide ? "Closest to you" : "Near you"}</p>
          <h2 className="mt-1 font-display font-extrabold text-4xl text-white">{wide ? `Nothing within ${miles} miles. The nearest leagues to` : "Leagues near"} {city}{state ? `, ${state}` : ""}</h2>
        </div>
        <Link href={all} className="font-semibold text-white/70 underline underline-offset-4 hover:text-white">See all near you</Link>
      </div>
      <div className="mt-6 grid gap-4">{results.map((r) => <ResultCard key={r.id} r={r} />)}</div>
      <p className="mt-4 text-sm text-white/45">Not where you are? Type your zip code above or tap Use my location.</p>
    </div>
  );
}

function Empty({ title, body, cta }: { title: string; body: string; cta?: boolean }) {
  return (
    <div className="mt-12 rounded-3xl border border-dashed border-white/20 p-10 text-center text-white">
      <p className="font-display font-extrabold text-3xl">{title}</p>
      <p className="mt-2 text-white/60">{body}</p>
      {cta && <Link href="/leagues/new" className="mt-6 inline-block rounded-full bg-white text-night font-bold px-6 py-3 hover:bg-gold hover:text-white transition-colors">Register your league</Link>}
    </div>
  );
}


export default function Home({ searchParams }: { searchParams: SP }) {
  return (
    <div className="bg-night text-white">
      {/* Hero: night game under the lights */}
      <section className="relative overflow-hidden grain">
        <div className="absolute inset-0 bg-[radial-gradient(80%_60%_at_50%_0%,#1f4fbf_0%,#0b1f4d_45%,#050c22_85%)]" aria-hidden="true" />
        <StadiumLights />
        <FieldArt />
        <div className="relative max-w-6xl mx-auto px-5 pt-32 pb-16 min-h-[92vh] flex flex-col items-center justify-center text-center">
          <h1><span className="sr-only">Lacrosse HQ</span><Crest height={280} className="w-auto h-[170px] sm:h-[240px] lg:h-[280px] drop-shadow-[0_20px_60px_rgba(232,36,60,.35)]" /></h1>
          <p className="mt-4 font-display font-bold text-2xl sm:text-3xl tracking-wide text-white/90">Every goal. Every ground ball.</p>
          <p className="mt-3 text-lg text-white/65 max-w-xl">Find a men’s box or field lacrosse league near you. Every point goes on your record.</p>
          <div id="find" className="mt-10 w-full scroll-mt-24">
            <Suspense fallback={<div className="h-20 max-w-3xl mx-auto rounded-full bg-white/10" />}><FinderBox searchParams={searchParams} /></Suspense>
            <CreateLeague />
            <Suspense fallback={null}><Spotlight /></Suspense>
          </div>
        </div>
        <div id="results" className="relative max-w-6xl mx-auto px-5 pb-20 empty:pb-0 scroll-mt-24">
          <Suspense fallback={null}><Results searchParams={searchParams} /></Suspense>
        </div>
      </section>

      {/* Live games: yours when signed in, everyone's otherwise */}
      <Suspense fallback={null}><LiveGames /></Suspense>

      {/* Stats */}
      <section className="relative overflow-hidden border-y hairline bg-[radial-gradient(70%_80%_at_100%_50%,rgba(232,36,60,.22),transparent)]">
        <div className="max-w-4xl mx-auto px-5 py-28">
          <div className="min-w-0">
            <h2 className="font-display font-black italic text-[2.6rem] sm:text-7xl leading-[.9]">Your numbers travel with you</h2>
            <p className="mt-6 text-lg text-white/65 max-w-lg leading-relaxed">Play box on Tuesdays and field on Sundays? Every season lands on the same profile, so your career line is one link away.</p>
            <div className="mt-10 glass rounded-[28px] border border-white/10 overflow-hidden">
            <div className="flex items-center justify-between gap-4 px-4 sm:px-6 py-5 border-b hairline">
              <div><p className="font-display font-extrabold text-2xl">Mike Russo #24</p><p className="text-sm text-white/50">Attack. Shoots left.</p></div>
              <p className="font-display font-black text-4xl sm:text-5xl gold-metal text-right leading-none">142<span className="block text-xs font-sans font-bold tracking-widest text-white/50">PTS</span></p>
            </div>
            <table className="w-full text-left tabular-nums text-sm sm:text-base">
              <caption className="sr-only">Example career stats</caption>
              <thead className="text-white/40 text-sm"><tr>{["Season", "League", "GP", "G", "A", "PTS"].map((h) => <th key={h} scope="col" className="px-2 first:pl-4 last:pr-4 sm:px-6 sm:first:pl-6 sm:last:pr-6 py-3 font-semibold">{h}</th>)}</tr></thead>
              <tbody>
                {[["2026", "Tuesday Box", 14, 31, 19, 50], ["2026", "Sunday Field", 10, 17, 12, 29], ["2025", "Tuesday Box", 16, 38, 25, 63]].map((r, i) => (
                  <tr key={i} className="border-t hairline">{r.map((c, j) => <td key={j} className={`px-2 first:pl-4 last:pr-4 sm:px-6 sm:first:pl-6 sm:last:pr-6 py-3.5 ${j === 1 ? "leading-tight" : ""} ${j === 5 ? "text-gold font-bold" : "text-white/80"}`}>{c}</td>)}</tr>
                ))}
                <tr className="border-t hairline font-bold bg-white/[.04] [&>td]:px-2 [&>td:first-child]:pl-4 [&>td:last-child]:pr-4 sm:[&>td]:px-6 [&>td]:py-4"><td>Career</td><td className="text-white/60 leading-tight">3 seasons</td><td>40</td><td>86</td><td>56</td><td className="text-gold">142</td></tr>
              </tbody>
            </table>
            </div>
            <Link href="/login?mode=signup" className="mt-9 inline-block rounded-full bg-white text-night font-bold px-8 py-4 hover:bg-gold hover:text-white transition-colors">Create your profile</Link>
          </div>
        </div>
      </section>

    </div>
  );
}
