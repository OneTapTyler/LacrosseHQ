import { Suspense } from "react";
import type { Metadata } from "next";
import Link from "next/link";
import { notFound, redirect } from "next/navigation";
import { supabaseServer } from "@/lib/supabase";
import { scoreGame } from "@/app/live/actions";
import { PeriodPips } from "@/app/components/LiveGameCard";
import { periodName, type Format } from "@/lib/lax";

type P = Promise<{ league: string }>;
type Game = {
  id: number; game_date: string; game_time: string | null; field: string | null; status: "scheduled" | "live" | "final";
  home_team_id: number; away_team_id: number; home_score: number | null; away_score: number | null;
  period: number;
};

export const metadata: Metadata = { title: "Scorekeeper | Lacrosse HQ" };

const fmtDate = (d: string) => new Date(d + "T12:00:00").toLocaleDateString("en-US", { weekday: "short", month: "short", day: "numeric" });

function Btn({ id, op, path, children, tone = "plain", label }: { id: number; op: string; path: string; children: React.ReactNode; tone?: "plain" | "gold" | "red" | "on"; label?: string }) {
  const tones = { plain: "bg-white/10 hover:bg-white/20 text-white", gold: "bg-gold text-white hover:brightness-110", red: "bg-cardinal text-white hover:brightness-110", on: "bg-gold text-white" };
  return (
    <form action={scoreGame}>
      <input type="hidden" name="game_id" value={id} /><input type="hidden" name="op" value={op} /><input type="hidden" name="path" value={path} />
      <button aria-label={label} className={`w-full min-h-12 rounded-xl px-4 py-3 font-bold ${tones[tone]}`}>{children}</button>
    </form>
  );
}

function LiveControls({ g, away, home, path, format }: { g: Game; away: string; home: string; path: string; format: Format }) {
  return (
    <section className="rounded-3xl glass border border-white/15 p-5 sm:p-6">
      <div className="flex items-center justify-between text-sm font-semibold">
        <span className="inline-flex items-center gap-2 text-cardinal uppercase tracking-wider"><span className="size-2 rounded-full bg-cardinal animate-pulse" />Live</span>
        <span className="flex items-center gap-3 text-white/60">{periodName(g.period, format)}<PeriodPips period={g.period} format={format} /></span>
      </div>

      <div className="mt-5 grid gap-3">
        {([[away, g.away_score, "away"], [home, g.home_score, "home"]] as const).map(([name, score, side]) => (
          <div key={side} className="grid grid-cols-[1fr_auto_auto_auto] items-center gap-2">
            <p className="font-display font-extrabold text-2xl truncate">{name}</p>
            <Btn id={g.id} op={`${side}-`} path={path} label={`Take a goal away from ${name}`}>−</Btn>
            <p className="w-14 text-center font-display font-black text-4xl tabular-nums">{score ?? 0}</p>
            <Btn id={g.id} op={`${side}+`} path={path} tone="gold" label={`Add a goal for ${name}`}>+</Btn>
          </div>
        ))}
      </div>
      <p className="mt-4 text-sm text-white/55">Quick score only. To track goals, assists and saves, use the game sheet.</p>

      <Link href={`${path.replace(/\/score$/, "")}/book/${g.id}`} className="mt-5 block rounded-xl bg-white text-night text-center font-bold px-4 py-3 hover:bg-gold hover:text-white">Open the game sheet</Link>
      <div className="mt-5 grid grid-cols-3 gap-2 border-t border-white/10 pt-5">
        <Btn id={g.id} op="prev" path={path}>Back a period</Btn>
        <Btn id={g.id} op="next" path={path}>Next {format === "field" ? "quarter" : "period"}</Btn>
        <Btn id={g.id} op="final" path={path} tone="red">End game</Btn>
      </div>
    </section>
  );
}

async function Scorekeeper({ params }: { params: P }) {
  const key = (await params).league;
  const supabase = await supabaseServer();
  const q = () => supabase.from("leagues").select("id, name, slug, format");
  // Web address first; an all-number key can also be a league id
  let league = (await q().eq("slug", key.toLowerCase()).maybeSingle()).data;
  if (!league && /^\d+$/.test(key)) league = (await q().eq("id", key).maybeSingle()).data;
  if (!league) notFound();
  const leaguePath = `/${league.slug ?? league.id}`;
  const path = `${leaguePath}/score`;
  const { data: { user } } = await supabase.auth.getUser();
  if (!user) redirect(`/login?next=${encodeURIComponent(path)}`);
  const [{ data: runs }, { data: games }, { data: teams }] = await Promise.all([
    supabase.rpc("can_run_league", { lid: league.id }),
    supabase.from("league_games").select("*").eq("league_id", league.id).order("game_date").order("game_time", { nullsFirst: false }),
    supabase.from("league_teams").select("id, name").eq("league_id", league.id),
  ]);
  const keep = new Set<number>();
  if (!runs) {
    const checks = await Promise.all((teams ?? []).map(async (t) => [t.id as number, (await supabase.rpc("can_keep_book", { tid: t.id })).data] as const));
    for (const [id, ok] of checks) if (ok) keep.add(id);
    if (!keep.size) return <p className="mt-10 text-white/70">Only the commissioner, team managers and people with a day pass can keep score in {league.name}. <Link href={leaguePath} className="underline">Back to the league</Link></p>;
  }
  const names = new Map((teams ?? []).map((t) => [t.id as number, t.name as string]));
  const team = (id: number) => names.get(id) ?? "TBA";
  const G = ((games ?? []) as Game[]).filter((g) => runs || keep.has(g.home_team_id) || keep.has(g.away_team_id));
  const today = new Date().toISOString().slice(0, 10);
  const live = G.filter((g) => g.status === "live");
  const ready = G.filter((g) => g.status === "scheduled" && g.game_date <= today).reverse().concat(G.filter((g) => g.status === "scheduled" && g.game_date > today)).slice(0, 12);
  const finals = G.filter((g) => g.status === "final").reverse().slice(0, 6);

  return (
    <>
      <p className="mt-2 text-white/60">{league.name}. Fans see every tap on the Lacrosse HQ homepage within 15 seconds.</p>
      <Link href={leaguePath} className="mt-2 inline-block text-sm font-semibold underline">Back to the league</Link>

      {live.length > 0 && <div className="mt-8 grid gap-6 lg:grid-cols-2">{live.map((g) => <LiveControls key={g.id} g={g} away={team(g.away_team_id)} home={team(g.home_team_id)} path={path} format={league.format === "field" ? "field" : "box"} />)}</div>}

      <h2 className="mt-12 font-display font-extrabold text-3xl">Start a game</h2>
      {ready.length ? (
        <ul className="mt-4 divide-y divide-white/10 rounded-2xl border border-white/10">
          {ready.map((g) => (
            <li key={g.id} className="grid gap-3 px-5 py-4 sm:grid-cols-[1fr_auto] sm:items-center">
              <div><p className="font-semibold">{team(g.away_team_id)} <span className="text-white/45 font-normal">at</span> {team(g.home_team_id)}</p>
                <p className="text-sm text-white/50">{[fmtDate(g.game_date), g.game_time, g.field].filter(Boolean).join(" · ")}</p></div>
              <Btn id={g.id} op="start" path={path} tone="gold">Start game</Btn>
            </li>
          ))}
        </ul>
      ) : <p className="mt-4 text-white/60">No scheduled games left.</p>}

      {finals.length > 0 && (
        <>
          <h2 className="mt-12 font-display font-extrabold text-3xl">Recent finals</h2>
          <ul className="mt-4 divide-y divide-white/10 rounded-2xl border border-white/10">
            {finals.map((g) => (
              <li key={g.id} className="grid gap-3 px-5 py-4 sm:grid-cols-[1fr_auto] sm:items-center">
                <p className="font-semibold">{team(g.away_team_id)} {g.away_score ?? 0}, {team(g.home_team_id)} {g.home_score ?? 0} <span className="text-white/45 font-normal">· {fmtDate(g.game_date)}</span></p>
                <Btn id={g.id} op="resume" path={path}>Reopen as live</Btn>
              </li>
            ))}
          </ul>
        </>
      )}
    </>
  );
}

export default function ScorePage({ params }: { params: P }) {
  return (
    <div className="bg-night text-white min-h-screen">
      <div className="max-w-5xl mx-auto px-5 pt-32 pb-24">
        <h1 className="font-display font-black italic text-5xl sm:text-6xl leading-none">Scorekeeper</h1>
        <Suspense fallback={<div className="mt-8 h-64 rounded-3xl bg-white/5" />}><Scorekeeper params={params} /></Suspense>
      </div>
    </div>
  );
}
