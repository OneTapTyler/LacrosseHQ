import { Suspense } from "react";
import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { supabaseServer } from "@/lib/supabase";
import { endGameFromBook, deleteEvent, setPeriod, setDressed } from "@/app/book/actions";
import GameSheetPad from "@/app/components/GameSheetPad";
import BoxScore, { LineScore } from "@/app/components/BoxScore";
import AutoRefresh from "@/app/components/AutoRefresh";
import { describe, periodName, regulation, scoreOf, EVENT_COLS, type Event, type Format } from "@/lib/lax";

type P = Promise<{ league: string; game: string }>;
type SP = Promise<{ side?: string; error?: string; notice?: string }>;

export const metadata: Metadata = { title: "Game sheet | Lacrosse HQ" };

async function Sheet({ params, searchParams }: { params: P; searchParams: SP }) {
  const { league: key, game: gameKey } = await params;
  const sp = await searchParams;
  const supabase = await supabaseServer();
  const q = () => supabase.from("leagues").select("id, name, slug, format, primary_color, accent_color");
  // Web address first; an all-number key can also be a league id
  let league = (await q().eq("slug", key.toLowerCase()).maybeSingle()).data;
  if (!league && /^\d+$/.test(key)) league = (await q().eq("id", key).maybeSingle()).data;
  if (!league) notFound();
  const format: Format = league.format === "field" ? "field" : "box";
  const leaguePath = `/${league.slug ?? league.id}`;
  const base = `${leaguePath}/book/${gameKey}`;
  const { data: { user } } = await supabase.auth.getUser();

  const { data: game } = await supabase.from("league_games").select("*").eq("id", Number(gameKey)).eq("league_id", league.id).maybeSingle();
  if (!game) notFound();
  const [{ data: canHome }, { data: canAway }, { data: teams }, { data: roster }, { data: evRows }, { data: dressed }] = await Promise.all([
    user ? supabase.rpc("can_keep_book", { tid: game.home_team_id }) : Promise.resolve({ data: false }),
    user ? supabase.rpc("can_keep_book", { tid: game.away_team_id }) : Promise.resolve({ data: false }),
    supabase.from("league_teams").select("id, name, color").in("id", [game.home_team_id, game.away_team_id]),
    supabase.from("roster_players").select("id, team_id, name, number, position").in("team_id", [game.home_team_id, game.away_team_id]).order("name"),
    supabase.from("game_events").select(EVENT_COLS).eq("game_id", game.id).order("id"),
    supabase.from("game_rosters").select("team_id, player_id").eq("game_id", game.id),
  ]);
  const team = (id: number) => (teams ?? []).find((t) => t.id === id);
  const home = team(game.home_team_id)?.name ?? "Home", away = team(game.away_team_id)?.name ?? "Away";
  const playersOf = (tid: number) => (roster ?? []).filter((p) => p.team_id === tid).map((p) => ({ id: p.id as number, name: p.name as string, number: (p.number as string | null) ?? null, position: (p.position as string | null) ?? null }));
  const names = new Map((roster ?? []).map((p) => [p.id as number, p.name as string]));
  const nm = (id: number | null) => (id ? names.get(id) ?? "Removed player" : "Unknown");

  // Everyone can read both sheets; you can only write in the sheet of a team you keep
  const side: "home" | "away" = sp.side === "away" || sp.side === "home" ? sp.side : canHome ? "home" : canAway ? "away" : "home";
  const canEdit = !!(side === "home" ? canHome : canAway);
  const here = `${base}?side=${side}`;
  const all = (evRows ?? []) as Event[];
  const mine = all.filter((e) => e.book_side === side);
  const score = scoreOf(mine);
  const final = game.status === "final";
  const period = Math.max(1, game.period ?? 1, ...mine.map((e) => e.period));
  const reg = regulation(format);
  const lastGoalie = (s: "home" | "away") => [...mine].reverse().find((e) => (e.kind === "goal" || e.kind === "save") && e.team_side !== s && e.other_id)?.other_id ?? undefined;
  const colorOf = (id: number, fallback: string) => { const c = team(id)?.color as string | null | undefined; return c && /^#[0-9a-f]{6}$/i.test(c) ? c : fallback; };
  const tied = score.home === score.away;
  const poss = (n: string) => (n.endsWith("s") ? `${n}'` : `${n}'s`);
  const periods = Array.from(new Set(mine.map((e) => e.period))).sort((a, b) => b - a);

  return (
    <>
      <p className="mt-2 text-white/60">{away} at {home} · {league.name} · {format === "field" ? "Field" : "Box"}{final && " · Final"}</p>
      <nav aria-label="Which sheet" className="mt-5 inline-flex rounded-full bg-white/10 p-1">
        {(["home", "away"] as const).map((s) => (
          <Link key={s} href={`${base}?side=${s}`} aria-current={side === s ? "page" : undefined}
            className={`rounded-full px-5 py-2 text-sm font-bold ${side === s ? "bg-gold text-white" : "text-white/75 hover:text-white"}`}>{s === "home" ? `${home} sheet` : `${away} sheet`}</Link>
        ))}
      </nav>
      <p className="mt-4 text-sm text-white/55">
        {side === "home" ? `${poss(home)} sheet (home). It's the official one.` : `${poss(away)} sheet (away). It only counts if ${home} isn't keeping one.`}
        {canEdit ? " You can edit this sheet." : " You can view this sheet but only edit your own team's."}
      </p>

      {sp.error && <p role="alert" className="mt-5 rounded-2xl bg-cardinal/20 border border-cardinal px-5 py-3 font-semibold">{sp.error}</p>}
      {sp.notice && <p role="status" className="mt-5 rounded-2xl bg-white/10 border border-white/20 px-5 py-3 font-semibold">{sp.notice}</p>}
      {!final && !canEdit && <AutoRefresh seconds={15} />}

      <section aria-label="Line score" className="mt-6"><LineScore events={mine} away={away} home={home} format={format} current={final ? 0 : period} /></section>

      {!final && canEdit && (
        <div className="mt-8">
          <p className="mb-4 text-center text-xs font-bold uppercase tracking-widest text-white/45">Keep the game sheet</p>
          <GameSheetPad gameId={game.id} side={side} path={base} period={period} format={format}
            score={score} goalies={{ home: lastGoalie("home"), away: lastGoalie("away") }}
            away={{ id: game.away_team_id, name: away, color: colorOf(game.away_team_id, "#d7263d"), players: playersOf(game.away_team_id) }}
            home={{ id: game.home_team_id, name: home, color: colorOf(game.home_team_id, "#1f4fbf"), players: playersOf(game.home_team_id) }} />

          <div className="mt-5 grid grid-cols-2 gap-2">
            {period > 1 && (
              <form action={setPeriod}>
                <input type="hidden" name="game_id" value={game.id} /><input type="hidden" name="period" value={period - 1} /><input type="hidden" name="path" value={here} />
                <button className="w-full rounded-xl bg-white/10 px-4 py-3 font-bold hover:bg-white/20">Back to {periodName(period - 1, format, true)}</button>
              </form>
            )}
            {(period < reg || tied) && (
              <form action={setPeriod} className={period > 1 ? "" : "col-span-2"}>
                <input type="hidden" name="game_id" value={game.id} /><input type="hidden" name="period" value={period + 1} /><input type="hidden" name="path" value={here} />
                <button className="w-full rounded-xl bg-white text-night px-4 py-3 font-bold hover:bg-gold hover:text-white">Start {periodName(period + 1, format)}</button>
              </form>
            )}
          </div>
          {period >= reg && !tied && <p className="mt-4 rounded-2xl border border-gold bg-gold/10 px-5 py-4 text-center font-semibold">That&apos;s regulation. If time is up, tap &quot;End game and apply stats&quot; below.</p>}
        </div>
      )}

      <h2 className="mt-12 font-display font-extrabold text-3xl">Box score</h2>
      <div className="mt-4"><BoxScore events={mine} teams={[{ name: away, side: "away", players: playersOf(game.away_team_id) }, { name: home, side: "home", players: playersOf(game.home_team_id) }]} /></div>

      <h2 className="mt-12 font-display font-extrabold text-3xl">Play by play</h2>
      {periods.length ? periods.map((per) => (
        <section key={per} className="mt-5" aria-label={periodName(per, format)}>
          <h3 className="text-sm font-bold uppercase tracking-widest text-white/50">{periodName(per, format)}</h3>
          <ol className="mt-2 divide-y divide-white/10 rounded-2xl border border-white/10">
            {mine.filter((e) => e.period === per).reverse().map((e) => (
              <li key={e.id} className={`flex items-center gap-3 px-4 py-3 ${e.kind === "goal" ? "bg-cardinal/10" : ""}`}>
                <span className="w-14 shrink-0 truncate text-xs font-bold uppercase text-white/50">{e.team_side === "home" ? home : away}</span>
                <p className={`flex-1 ${e.kind === "goal" ? "font-bold" : ""}`}>{describe(e, nm)}</p>
                {!final && canEdit && (
                  <form action={deleteEvent}>
                    <input type="hidden" name="event_id" value={e.id} /><input type="hidden" name="game_id" value={game.id} /><input type="hidden" name="path" value={here} />
                    <button className="rounded-lg bg-white/10 px-3 py-1.5 text-sm font-bold hover:bg-white/20" aria-label={`Remove: ${describe(e, nm)}`}>Remove</button>
                  </form>
                )}
              </li>
            ))}
          </ol>
        </section>
      )) : <p className="mt-4 text-white/55">Nothing on this sheet yet.</p>}

      {!final && (canHome || canAway) && (
        <section className="mt-12" aria-labelledby="dressed-h">
          <h2 id="dressed-h" className="font-display font-extrabold text-3xl">Who dressed</h2>
          <p className="mt-1 text-sm text-white/55">Check everyone who played, so they get credit for a game even without a stat.</p>
          <div className="mt-4 grid gap-4 md:grid-cols-2">
            {[game.away_team_id, game.home_team_id].filter((tid) => (tid === game.home_team_id ? canHome : canAway)).map((tid: number) => (
              <form key={tid} action={setDressed} className="rounded-2xl border border-white/10 p-4">
                <input type="hidden" name="game_id" value={game.id} /><input type="hidden" name="team_id" value={tid} /><input type="hidden" name="path" value={here} />
                <p className="font-bold">{team(tid)?.name}</p>
                <ul className="mt-2 grid grid-cols-2 gap-1.5">
                  {playersOf(tid).map((pl) => (
                    <li key={pl.id}><label className="flex items-center gap-2 rounded-lg px-2 py-1.5 hover:bg-white/5">
                      <input type="checkbox" name="player" value={pl.id} defaultChecked={(dressed ?? []).some((d) => d.player_id === pl.id)} className="size-5 accent-[var(--color-gold)]" />
                      <span className="truncate text-sm">{pl.number ? `#${pl.number} ` : ""}{pl.name}</span></label></li>
                  ))}
                </ul>
                <button className="mt-3 rounded-xl bg-white/10 px-4 py-2 text-sm font-bold hover:bg-white/20">Save</button>
              </form>
            ))}
          </div>
        </section>
      )}

      <div className="mt-10 flex flex-wrap gap-3 border-t border-white/10 pt-6">
        {(canHome || canAway) && !final && <Link href="/book/practice" className="rounded-xl border border-dashed border-gold/70 px-5 py-3 font-bold text-gold hover:bg-gold/10">Practice the game sheet</Link>}
        {(canHome || canAway) && <Link href={`${leaguePath}/score`} className="rounded-xl bg-white/10 px-5 py-3 font-bold hover:bg-white/20">Live scoreboard</Link>}
        {!final && (canHome || canAway) && (
          <form action={endGameFromBook}>
            <input type="hidden" name="game_id" value={game.id} /><input type="hidden" name="path" value={here} />
            <button className="rounded-xl bg-cardinal px-5 py-3 font-bold hover:brightness-110">End game and apply stats</button>
          </form>
        )}
      </div>
    </>
  );
}

export default function SheetPage({ params, searchParams }: { params: P; searchParams: SP }) {
  return (
    <div className="bg-night text-white min-h-screen">
      <div className="max-w-3xl mx-auto px-5 pt-32 pb-24">
        <h1 className="font-display font-black italic text-5xl sm:text-6xl leading-none">Game sheet</h1>
        <Suspense fallback={<div className="mt-8 h-64 rounded-3xl bg-white/5" />}><Sheet params={params} searchParams={searchParams} /></Suspense>
      </div>
    </div>
  );
}
