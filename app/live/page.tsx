import { Suspense } from "react";
import type { Metadata } from "next";
import Link from "next/link";
import { liveGames, myLeagueIds } from "@/lib/live";
import LiveGameCard from "../components/LiveGameCard";
import AutoRefresh from "../components/AutoRefresh";

export const metadata: Metadata = { title: "Live games | Lacrosse HQ" };

type SP = Promise<{ view?: string }>;

async function LiveList({ searchParams }: { searchParams: SP }) {
  const { view } = await searchParams;
  const { user, ids } = await myLeagueIds();
  const all = !user || view === "all";
  const games = all ? await liveGames() : await liveGames(ids ?? []);
  const tabs: [string, string, boolean][] = user ? [["My live games", "/live", !all], ["All live games", "/live?view=all", all]] : [];

  return (
    <>
      {!!tabs.length && (
        <nav aria-label="Live game views" className="mt-8 inline-flex rounded-full bg-white/10 p-1">
          {tabs.map(([label, href, on]) => (
            <Link key={href} href={href} aria-current={on ? "page" : undefined}
              className={`rounded-full px-5 py-2 text-sm font-bold ${on ? "bg-gold text-white" : "text-white/75 hover:text-white"}`}>{label}</Link>
          ))}
        </nav>
      )}
      {games.length ? (
        <div className="mt-8 grid gap-4 sm:grid-cols-2 lg:grid-cols-3">{games.map((g) => <LiveGameCard key={g.id} g={g} />)}</div>
      ) : (
        <div className="mt-10 rounded-3xl border border-dashed border-white/20 p-10 text-center">
          <p className="font-display font-extrabold text-3xl">{all ? "No games are live right now." : "None of your leagues are playing right now."}</p>
          {!all && <Link href="/live?view=all" className="mt-6 inline-block rounded-full bg-white text-night font-bold px-6 py-3 hover:bg-gold hover:text-white transition-colors">See all live games</Link>}
        </div>
      )}
    </>
  );
}

export default function LivePage({ searchParams }: { searchParams: SP }) {
  return (
    <div className="bg-night text-white min-h-screen">
      <AutoRefresh />
      <div className="max-w-6xl mx-auto px-5 pt-32 pb-24">
        <h1 className="flex items-center gap-3 font-display font-black italic text-5xl sm:text-7xl leading-none">
          <span className="size-4 rounded-full bg-cardinal animate-pulse" aria-hidden="true" />Live games
        </h1>
        <p className="mt-3 text-white/60">Scores, outs and runners update on their own every 15 seconds.</p>
        <Suspense fallback={<div className="mt-8 h-64 rounded-3xl bg-white/5" />}><LiveList searchParams={searchParams} /></Suspense>
      </div>
    </div>
  );
}
