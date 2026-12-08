import { Suspense } from "react";
import type { Metadata } from "next";
import Link from "next/link";
import { redirect } from "next/navigation";
import { supabaseServer } from "@/lib/supabase";

export const metadata: Metadata = { title: "My schedule | Lacrosse HQ" };

type G = {
  id: number; league_id: number; game_date: string; game_time: string | null; field: string | null; status: string;
  home_team_id: number; away_team_id: number; home_score: number | null; away_score: number | null;
  league: { name: string; slug: string | null } | null;
};

const fmt = (d: string) => new Date(d + "T12:00:00").toLocaleDateString("en-US", { weekday: "short", month: "short", day: "numeric" });

async function Schedule() {
  const supabase = await supabaseServer();
  const { data: { user } } = await supabase.auth.getUser();
  if (!user) redirect("/login?next=/schedule");
  const [{ data: onRoster }, { data: managing }] = await Promise.all([
    supabase.from("roster_players").select("team_id").eq("profile_id", user.id),
    supabase.from("team_managers").select("team_id").eq("user_id", user.id),
  ]);
  const mine = new Set([...(onRoster ?? []), ...(managing ?? [])].map((r) => r.team_id as number).filter(Boolean));
  const manages = new Set((managing ?? []).map((r) => r.team_id as number));
  if (!mine.size) {
    return (
      <div className="mt-10 rounded-3xl border border-dashed border-white/20 p-10 text-center">
        <p className="font-display font-extrabold text-3xl">You&apos;re not on a team yet.</p>
        <p className="mt-2 text-white/60">Join a league and pick your team. Once the manager approves you, your games show up here.</p>
        <Link href="/#find" className="mt-6 inline-block rounded-full bg-white text-night font-bold px-6 py-3 hover:bg-gold hover:text-white">Find a league</Link>
      </div>
    );
  }
  const ids = [...mine];
  const { data } = await supabase.from("league_games")
    .select("id, league_id, game_date, game_time, field, status, home_team_id, away_team_id, home_score, away_score, league:leagues(name, slug)")
    .or(`home_team_id.in.(${ids.join(",")}),away_team_id.in.(${ids.join(",")})`)
    .order("game_date").order("game_time", { nullsFirst: false });
  const games = (data ?? []) as unknown as G[];
  const teamIds = [...new Set(games.flatMap((g) => [g.home_team_id, g.away_team_id]))];
  const { data: teams } = await supabase.from("league_teams").select("id, name").in("id", teamIds.length ? teamIds : [0]);
  const tn = (id: number) => (teams ?? []).find((t) => t.id === id)?.name ?? "TBA";
  const today = new Date().toLocaleDateString("en-CA", { timeZone: "America/New_York" });
  const upcoming = games.filter((g) => g.status === "live" || (g.status === "scheduled" && g.game_date >= today));
  const past = games.filter((g) => !upcoming.includes(g)).reverse().slice(0, 8);

  const Row = ({ g }: { g: G }) => {
    const myTeam = mine.has(g.home_team_id) ? g.home_team_id : g.away_team_id;
    const home = myTeam === g.home_team_id;
    const opp = home ? g.away_team_id : g.home_team_id;
    const path = `/${g.league?.slug ?? g.league_id}`;
    const us = home ? g.home_score : g.away_score, them = home ? g.away_score : g.home_score;
    return (
      <li className="grid gap-3 px-5 py-4 sm:grid-cols-[7rem_1fr_auto] sm:items-center">
        <p className="font-bold">{fmt(g.game_date)}<span className="block text-sm font-normal text-white/50">{g.game_time ?? "Time TBA"}</span></p>
        <div>
          <p className="font-semibold">{tn(myTeam)} <span className="text-white/45 font-normal">{home ? "vs" : "at"}</span> {tn(opp)}
            {g.status === "live" && <span className="ml-2 rounded-full bg-cardinal px-2 py-0.5 text-xs font-bold">LIVE</span>}
            {g.status === "final" && us !== null && <span className="ml-2 tabular-nums text-white/70">{(us ?? 0) > (them ?? 0) ? "W" : (us ?? 0) < (them ?? 0) ? "L" : "T"} {us}-{them}</span>}</p>
          <p className="text-sm text-white/50"><Link href={path} className="hover:text-white underline-offset-2 hover:underline">{g.league?.name}</Link>{g.field ? ` · ${g.field}` : ""}</p>
        </div>
        <div className="flex gap-2 text-sm">
          {(g.status !== "scheduled" || manages.has(myTeam)) && (
            <Link href={`${path}/book/${g.id}?side=${home ? "home" : "away"}`} className="rounded-xl bg-white/10 px-4 py-2 font-bold hover:bg-white/20">
              {manages.has(myTeam) && g.status !== "final" ? "Keep the sheet" : "Game sheet"}</Link>
          )}
        </div>
      </li>
    );
  };

  return (
    <>
      <h2 className="mt-10 font-display font-extrabold text-3xl">Coming up</h2>
      {upcoming.length ? <ul className="mt-4 divide-y divide-white/10 rounded-2xl border border-white/10">{upcoming.map((g) => <Row key={g.id} g={g} />)}</ul>
        : <p className="mt-4 text-white/60">No games on the schedule yet.</p>}
      {past.length > 0 && (
        <>
          <h2 className="mt-12 font-display font-extrabold text-3xl">Recent</h2>
          <ul className="mt-4 divide-y divide-white/10 rounded-2xl border border-white/10">{past.map((g) => <Row key={g.id} g={g} />)}</ul>
        </>
      )}
    </>
  );
}

export default function SchedulePage() {
  return (
    <div className="bg-night text-white min-h-screen">
      <div className="max-w-4xl mx-auto px-5 pt-32 pb-24">
        <h1 className="font-display font-black italic text-5xl sm:text-6xl leading-none">My schedule</h1>
        <p className="mt-3 text-white/60">Every game for the teams you play on or manage.</p>
        <Suspense fallback={<div className="mt-8 h-64 rounded-3xl bg-white/5" />}><Schedule /></Suspense>
      </div>
    </div>
  );
}
