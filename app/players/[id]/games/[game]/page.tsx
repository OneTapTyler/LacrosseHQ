import { Suspense } from "react";
import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { supabaseServer } from "@/lib/supabase";
import { lineFor, officialOnly, describe, periodName, points, KIND_LABEL, EVENT_COLS, type Event, type Format } from "@/lib/lax";
import PageHero from "../../../../components/PageHero";

type P = Promise<{ id: string; game: string }>;

export const metadata: Metadata = { title: "Game stats | Lacrosse HQ" };

const fmt = (d: string) => new Date(`${d}T12:00:00`).toLocaleDateString("en-US", { weekday: "long", month: "long", day: "numeric", year: "numeric" });

async function PlayerGame({ params }: { params: P }) {
  const { id, game } = await params;
  if (!/^\d+$/.test(id) || !/^\d+$/.test(game)) notFound();
  const supabase = await supabaseServer();
  const [{ data: p }, { data: g }, { data: rows }] = await Promise.all([
    supabase.from("roster_players").select("id, name, number, team_id, league_teams!roster_players_team_id_fkey(name, leagues(id, name, slug, primary_color, format))").eq("id", Number(id)).maybeSingle(),
    supabase.from("league_games").select("id, league_id, game_date, game_time, field, status, home_team_id, away_team_id, home_score, away_score").eq("id", Number(game)).maybeSingle(),
    supabase.from("game_events").select(EVENT_COLS).eq("game_id", Number(game)).order("id"),
  ]);
  if (!p || !g) notFound();
  type T = { name: string; leagues: { id: number; name: string; slug: string | null; primary_color: string | null; format: string | null } | null } | null;
  const team = (p as unknown as { league_teams: T }).league_teams;
  const league = team?.leagues ?? null;

  const pid = p.id as number;
  const sheet = officialOnly((rows ?? []) as Event[]);
  const mine = sheet.filter((e) => [e.player_id, e.assist_id, e.other_id].includes(pid));
  const line = lineFor(mine, pid);
  const format = (league?.format === "field" ? "field" : "box") as Format;
  const ids = [...new Set(mine.flatMap((e) => [e.player_id, e.assist_id, e.other_id]).filter(Boolean))] as number[];
  const { data: who } = ids.length ? await supabase.from("roster_players").select("id, name").in("id", ids) : { data: [] };
  const nm = (x: number | null) => (x === pid ? p.name : (who ?? []).find((w) => w.id === x)?.name ?? "Unknown");
  const home = g.home_team_id === p.team_id;
  const { data: opp } = await supabase.from("league_teams").select("name").eq("id", home ? g.away_team_id : g.home_team_id).maybeSingle();
  const us = home ? g.home_score : g.away_score; const them = home ? g.away_score : g.home_score;
  const res = g.status !== "final" ? "Live" : (us ?? 0) > (them ?? 0) ? "Win" : (us ?? 0) < (them ?? 0) ? "Loss" : "Tie";
  const bookHref = league ? `/${league.slug ?? league.id}/book/${g.id}` : null;
  const cells: [string, string | number][] = [["G", line.goals], ["A", line.assists], ["PTS", points(line)], ["SH", line.shots], ["GB", line.ground_balls], ["CT", line.caused_turnovers], ["TO", line.turnovers], ["FO", `${line.faceoffs_won}-${line.faceoffs_taken}`], ["PIM", line.penalty_minutes], ...(line.saves + line.goals_against ? [["SV", line.saves], ["GA", line.goals_against]] as [string, number][] : [])];

  return (
    <>
      <PageHero title={`${home ? "vs" : "at"} ${opp?.name ?? "TBA"}`} sub={`${fmt(g.game_date)}${g.field ? ` · ${g.field}` : ""}`} color={league?.primary_color ?? undefined}>
        <Link href={`/players/${p.id}`} className="inline-block mb-4 text-white/75 hover:text-white font-semibold">‹ {p.name}{p.number ? ` #${p.number}` : ""}</Link>
        {us !== null && them !== null && <p className="font-display font-black text-6xl text-gold leading-none mb-2">{res} {us}-{them}</p>}
      </PageHero>
      <div className="max-w-4xl mx-auto px-5 py-12 space-y-10">
        <section aria-labelledby="line-h">
          <h2 id="line-h" className="font-display font-extrabold text-4xl">His line</h2>
          <div className="mt-4 overflow-x-auto rounded-2xl bg-white ring-1 ring-ink/10">
            <table className="w-full text-left tabular-nums">
              <caption className="sr-only">Stat line for this game</caption>
              <thead className="text-sm text-ink/50 bg-chalk"><tr>{cells.map(([h]) => <th key={h} scope="col" className="px-4 py-3 font-semibold">{h}</th>)}</tr></thead>
              <tbody><tr>{cells.map(([h, v]) => <td key={h} className={`px-4 py-3 ${h === "PTS" ? "font-bold text-royal" : ""}`}>{v}</td>)}</tr></tbody>
            </table>
          </div>
        </section>

        <section aria-labelledby="abs-h">
          <h2 id="abs-h" className="font-display font-extrabold text-4xl">Play by play</h2>
          {mine.length ? (
            <ol className="mt-4 space-y-3">
              {mine.map((e) => {
                const good = (e.kind === "goal" && (e.player_id === pid || e.assist_id === pid)) || (e.kind === "save" && e.other_id === pid) || (e.kind === "faceoff" && e.player_id === pid);
                return (
                  <li key={e.id} className="flex items-center gap-4 rounded-2xl bg-white ring-1 ring-ink/10 px-4 py-4">
                    <span className={`grid size-12 shrink-0 place-items-center rounded-xl font-display font-black text-base ${good ? "bg-royal text-white" : "bg-chalk text-ink/70"}`}>{periodName(e.period, format, true)}</span>
                    <div className="flex-1">
                      <p className="font-semibold">{describe(e, nm)}</p>
                      <p className="text-sm text-ink/50">{KIND_LABEL[e.kind]} · {periodName(e.period, format)}</p>
                    </div>
                  </li>
                );
              })}
            </ol>
          ) : <p className="mt-4 text-ink/60">Nothing on the game sheet for him in this game.</p>}
        </section>

        {bookHref && <Link href={bookHref} className="inline-block rounded-full bg-royal text-white px-6 py-3 font-semibold">See the full game sheet</Link>}
      </div>
    </>
  );
}

export default function Page({ params }: { params: P }) {
  return <Suspense fallback={<div className="h-96 bg-royal" />}><PlayerGame params={params} /></Suspense>;
}
