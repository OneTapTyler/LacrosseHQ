import Link from "next/link";
import { supabaseServer } from "@/lib/supabase";
import { points, savePct, foPct, type Totals } from "@/lib/lax";

type Team = { id: number; name: string; division: string | null; club_id: number | null; wins: number; losses: number; ties: number; goals_for: number; goals_against: number };
type Game = { id: number; game_date: string; game_time: string | null; field: string | null; home_team_id: number; away_team_id: number; home_score: number | null; away_score: number | null; status?: string };
type Player = Totals & { id: number; team_id: number | null; name: string; number: string | null; position: string | null };
type Att = { roster_player_id: number; games_played: number; team_games: number };
type Post = { id: number; kind: string; media_url: string; media_type: string; caption: string | null; created_at: string };

export const TEAM_VIEWS = [["stats", "Team stats"], ["roster", "Roster"], ["schedule", "Schedule"], ["leaders", "Leaders"], ["highlights", "Highlights"]] as const;
type View = (typeof TEAM_VIEWS)[number][0];

const fmt = (d: string) => new Date(`${d}T12:00:00`).toLocaleDateString("en-US", { weekday: "short", month: "short", day: "numeric" });
const pct = (w: number, l: number, t = 0) => (w + l + t ? ((w + t / 2) / (w + l + t)).toFixed(3).replace(/^0/, "") : ".000");
const played = (g: Game) => g.status === "final" || (g.status !== "live" && g.home_score !== null && g.away_score !== null);

function Tile({ k, v, sub }: { k: string; v: string | number; sub?: string }) {
  return (
    <div className="lt-card border p-4">
      <p className="lt-num font-display font-black text-4xl leading-none tabular-nums">{v}</p>
      <p className="mt-1 text-sm font-semibold opacity-70">{k}</p>
      {sub && <p className="text-xs opacity-50">{sub}</p>}
    </div>
  );
}

export default async function TeamView({ team, teams, games, players, att, path, view: rawView, color, accent }: {
  team: Team; teams: Team[]; games: Game[]; players: Player[]; att: Att[]; path: string; view?: string; color: string; accent: string;
}) {
  const view: View = TEAM_VIEWS.some(([k]) => k === rawView) ? (rawView as View) : "stats";
  const base = `${path}?tab=teams&team=${team.id}`;
  const name = (id: number) => teams.find((t) => t.id === id)?.name ?? "TBA";
  const roster = players.filter((p) => p.team_id === team.id).sort((a, b) => (Number(a.number) || 99) - (Number(b.number) || 99) || a.name.localeCompare(b.name));
  const attBy = new Map(att.map((a) => [a.roster_player_id, a]));

  const mine = games.filter((g) => g.home_team_id === team.id || g.away_team_id === team.id);
  const results = mine.filter(played).map((g) => {
    const home = g.home_team_id === team.id;
    const us = (home ? g.home_score : g.away_score) ?? 0; const them = (home ? g.away_score : g.home_score) ?? 0;
    return { g, home, us, them, res: us > them ? "W" : us < them ? "L" : "T", opp: name(home ? g.away_team_id : g.home_team_id) };
  });
  const last5 = results.slice(-5);
  let streak = ""; for (const r of [...results].reverse()) { if (!streak) streak = r.res; else if (streak[0] !== r.res) break; else streak += r.res; }
  const streakLabel = streak ? `${streak[0]}${streak.length}` : "-";
  const today = new Date().toISOString().slice(0, 10);
  const next = mine.find((g) => !played(g) && g.game_date >= today);
  const live = mine.find((g) => g.status === "live");

  const tot = roster.reduce((t, p) => ({ g: t.g + p.goals, a: t.a + p.assists, sh: t.sh + p.shots, gb: t.gb + p.ground_balls, ct: t.ct + p.caused_turnovers, fw: t.fw + p.faceoffs_won, ft: t.ft + p.faceoffs_taken, pim: t.pim + p.penalty_minutes, sv: t.sv + p.saves, ga: t.ga + p.goals_against }), { g: 0, a: 0, sh: 0, gb: 0, ct: 0, fw: 0, ft: 0, pim: 0, sv: 0, ga: 0 });
  const division = teams.filter((t) => (t.division ?? "") === (team.division ?? "")).sort((a, b) => b.wins - a.wins || a.losses - b.losses);
  const place = division.findIndex((t) => t.id === team.id) + 1;
  const diff = team.goals_for - team.goals_against;
  const gp = team.wins + team.losses + team.ties;
  const record = `${team.wins}-${team.losses}${team.ties ? `-${team.ties}` : ""}`;

  const posts = view === "highlights" && team.club_id
    ? (((await (await supabaseServer()).from("club_posts").select("id, kind, media_url, media_type, caption, created_at").eq("club_id", team.club_id).order("created_at", { ascending: false }).limit(24)).data ?? []) as Post[])
    : [];


  return (
    <div id="team" className="scroll-mt-24">
      <Link href={`${path}?tab=teams`} className="text-sm font-semibold underline">All teams</Link>

      <div className="lt-card border mt-3 overflow-hidden">
        <div className="h-1.5" style={{ background: color }} aria-hidden="true" />
        <div className="grid gap-5 p-5 sm:grid-cols-[1fr_auto] sm:items-center">
          <div className="min-w-0">
            <p className="text-xs font-bold uppercase tracking-[.2em] opacity-55">Team</p>
            <h2 className="lt-h font-display font-extrabold text-4xl sm:text-5xl leading-none">{team.name}</h2>
            {team.club_id && <Link href={`/teams/${team.club_id}`} className="mt-2 inline-block text-sm font-semibold underline underline-offset-2 opacity-70 hover:opacity-100">Team page across every league</Link>}
          </div>
          <dl className="grid grid-cols-3 divide-x divide-current/15 rounded-xl border border-current/15 text-center">
            <div className="px-4 py-2.5"><dt className="text-[11px] font-bold uppercase tracking-wider opacity-55">Record</dt><dd className="font-display font-black text-3xl tabular-nums leading-tight">{record}</dd></div>
            <div className="px-4 py-2.5"><dt className="text-[11px] font-bold uppercase tracking-wider opacity-55">Win %</dt><dd className="font-display font-black text-3xl tabular-nums leading-tight">{pct(team.wins, team.losses, team.ties)}</dd></div>
            <div className="px-4 py-2.5"><dt className="text-[11px] font-bold uppercase tracking-wider opacity-55">{team.division ? `${team.division} Div.` : "Standing"}</dt><dd className="font-display font-black text-3xl tabular-nums leading-tight">{place ? `${place}${["th", "st", "nd", "rd"][place] ?? "th"}` : "-"}</dd></div>
          </dl>
        </div>
      </div>

      <nav aria-label={`${team.name} sections`} className="mt-6 -mx-5 px-5 overflow-x-auto">
        <div className="flex gap-2 w-max">
          {TEAM_VIEWS.map(([k, label]) => (
            <Link key={k} href={`${k === "stats" ? base : `${base}&view=${k}`}#team`} aria-current={view === k ? "page" : undefined}
              className={`rounded-full px-4 py-2 text-sm font-bold whitespace-nowrap border ${view === k ? "text-white border-transparent" : "lt-card lt-hover"}`}
              style={view === k ? { background: color } : undefined}>{label}</Link>
          ))}
        </div>
      </nav>

      <div className="mt-6">
        {view === "stats" && (
          <div className="space-y-8">
            {live && <Link href={`${path}/book/${live.id}`} className="lt-card lt-hover border flex items-center gap-3 px-5 py-4 font-semibold"><span className="size-2.5 rounded-full bg-cardinal animate-pulse" aria-hidden="true" />Live now vs {name(live.home_team_id === team.id ? live.away_team_id : live.home_team_id)}: {live.home_team_id === team.id ? live.home_score : live.away_score}-{live.home_team_id === team.id ? live.away_score : live.home_score}</Link>}
            <section aria-label="Record">
              <div className="grid grid-cols-2 sm:grid-cols-4 gap-3">
                <Tile k="Games played" v={gp} sub={`${team.wins} wins, ${team.losses} losses${team.ties ? `, ${team.ties} ties` : ""}`} />
                <Tile k="Streak" v={streakLabel} />
                <Tile k="Goals scored" v={team.goals_for} sub={gp ? `${(team.goals_for / gp).toFixed(1)} a game` : undefined} />
                <Tile k="Goal diff" v={`${diff > 0 ? "+" : ""}${diff}`} sub={`${team.goals_against} allowed`} />
              </div>
            </section>
            <section aria-labelledby="bat-h">
              <h3 id="bat-h" className="lt-h font-display font-extrabold text-2xl">Team totals</h3>
              <div className="mt-3 grid grid-cols-3 sm:grid-cols-6 gap-3">
                {[["Goals", tot.g], ["Assists", tot.a], ["Ground balls", tot.gb], ["Caused TOs", tot.ct], ["Faceoff %", foPct({ faceoffs_won: tot.fw, faceoffs_taken: tot.ft })], ["Save %", savePct({ saves: tot.sv, goals_against: tot.ga })]].map(([k, v]) => <Tile key={k} k={String(k)} v={v} />)}
              </div>
            </section>
            <div className="grid gap-6 md:grid-cols-2">
              <section className="lt-card border p-5" aria-labelledby="form-h">
                <h3 id="form-h" className="lt-h font-display font-extrabold text-xl">Last 5</h3>
                {last5.length ? (
                  <ul className="mt-3 space-y-2">
                    {[...last5].reverse().map(({ g, home, us, them, res, opp }) => (
                      <li key={g.id} className="flex items-center gap-3">
                        <span className={`grid size-8 place-items-center rounded-full text-sm font-black ${res === "W" ? "bg-green-500 text-white" : res === "L" ? "bg-cardinal text-white" : "bg-ink/20"}`}>{res}</span>
                        <span className="flex-1 truncate">{home ? "vs" : "at"} {opp} <span className="opacity-50 text-sm">{fmt(g.game_date)}</span></span>
                        <span className="font-bold tabular-nums">{us}-{them}</span>
                      </li>
                    ))}
                  </ul>
                ) : <p className="mt-2 opacity-60">No finished games yet.</p>}
              </section>
              <section className="lt-card border p-5" aria-labelledby="next-h">
                <h3 id="next-h" className="lt-h font-display font-extrabold text-xl">Next game</h3>
                {next ? (
                  <div className="mt-3">
                    <p className="font-display font-extrabold text-2xl">{next.home_team_id === team.id ? "vs" : "at"} {name(next.home_team_id === team.id ? next.away_team_id : next.home_team_id)}</p>
                    <p className="opacity-60">{fmt(next.game_date)}{next.game_time ? `, ${next.game_time}` : ""}{next.field ? ` · ${next.field}` : ""}</p>
                  </div>
                ) : <p className="mt-2 opacity-60">Nothing on the schedule yet.</p>}
              </section>
            </div>
          </div>
        )}

        {view === "roster" && (roster.length ? (
          <ul className="grid gap-3 sm:grid-cols-2">
            {roster.map((p) => {
              const a = attBy.get(p.id);
              return (
                <li key={p.id}>
                  <Link href={`/players/${p.id}`} className="lt-card lt-hover border flex items-center gap-4 px-4 py-3 min-h-16">
                    <span className="grid size-12 shrink-0 place-items-center rounded-full font-display font-black text-xl text-white" style={{ background: color }}>{p.number ?? "-"}</span>
                    <span className="flex-1 min-w-0">
                      <span className="block lt-h font-display font-extrabold text-lg truncate">{p.name}</span>
                      <span className="block text-sm opacity-60">{[p.position, a?.team_games ? `${a.games_played}/${a.team_games} games` : null].filter(Boolean).join(" · ") || "Player"}</span>
                    </span>
                    <span className="text-right tabular-nums">
                      <span className="lt-num block font-bold">{points(p)} PTS</span>
                      <span className="block text-xs opacity-60">{p.goals} G · {p.assists} A</span>
                    </span>
                    <span aria-hidden="true" className="opacity-30 text-xl">›</span>
                  </Link>
                </li>
              );
            })}
          </ul>
        ) : <p className="opacity-60">The roster hasn&apos;t been added yet.</p>)}

        {view === "schedule" && (mine.length ? (
          <ul className="lt-card border divide-y divide-ink/5 overflow-hidden">
            {mine.map((g) => {
              const home = g.home_team_id === team.id;
              const us = home ? g.home_score : g.away_score; const them = home ? g.away_score : g.home_score;
              const res = played(g) ? ((us ?? 0) > (them ?? 0) ? "W" : (us ?? 0) < (them ?? 0) ? "L" : "T") : g.status === "live" ? "LIVE" : null;
              return (
                <li key={g.id}>
                  <Link href={`${path}/book/${g.id}`} className="flex items-center gap-3 px-4 py-3 hover:bg-ink/[.03]">
                    <span className="w-24 shrink-0 text-sm opacity-60">{fmt(g.game_date)}</span>
                    <span className="flex-1 truncate font-semibold">{home ? "vs" : "at"} {name(home ? g.away_team_id : g.home_team_id)}{g.game_time && !res ? <span className="opacity-50 font-normal"> · {g.game_time}</span> : null}</span>
                    {res ? <span className="tabular-nums font-bold"><span className={res === "W" ? "text-green-600" : res === "L" ? "text-cardinal" : ""}>{res}</span> {us}-{them}</span> : <span className="text-sm opacity-50">{g.field ?? ""}</span>}
                  </Link>
                </li>
              );
            })}
          </ul>
        ) : <p className="opacity-60">No games on the schedule yet.</p>)}

        {view === "leaders" && (() => {
          const by = (f: (p: Player) => number) => [...roster].filter((p) => f(p) > 0).sort((a, b) => f(b) - f(a));
          const cats: [string, Player[], (p: Player) => string | number][] = [
            ["Points", by(points), points],
            ["Goals", by((p) => p.goals), (p) => p.goals],
            ["Assists", by((p) => p.assists), (p) => p.assists],
            ["Ground balls", by((p) => p.ground_balls), (p) => p.ground_balls],
            ["Faceoffs won", by((p) => p.faceoffs_won), (p) => `${p.faceoffs_won} (${foPct(p)})`],
            ["Saves", by((p) => p.saves), (p) => p.saves],
          ];
          return roster.length ? (
            <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
              {cats.map(([label, list, val]) => (
                <section key={label} className="lt-card border p-5">
                  <h3 className="lt-h font-display font-extrabold text-lg">{label}</h3>
                  <ol className="mt-3 space-y-2">
                    {list.slice(0, 3).map((p, i) => (
                      <li key={p.id} className="flex items-center gap-3">
                        <span className="w-4 text-sm opacity-40">{i + 1}</span>
                        <Link href={`/players/${p.id}`} className="flex-1 truncate font-semibold hover:underline">{p.name}</Link>
                        <span className={`tabular-nums font-bold ${i === 0 ? "lt-num" : ""}`}>{val(p)}</span>
                      </li>
                    ))}
                  </ol>
                </section>
              ))}
            </div>
          ) : <p className="opacity-60">No stats yet.</p>;
        })()}

        {view === "highlights" && (
          <div>
            {posts.length ? (
              <div className="grid gap-4 grid-cols-2 lg:grid-cols-3">
                {posts.map((p) => (
                  <figure key={p.id} className="lt-card border overflow-hidden">
                    {p.media_type?.startsWith("video")
                      ? <video src={p.media_url} controls playsInline preload="metadata" className="aspect-square w-full object-cover bg-black" />
                      // eslint-disable-next-line @next/next/no-img-element
                      : <img src={p.media_url} alt={p.caption ?? `${team.name} photo`} loading="lazy" className="aspect-square w-full object-cover" />}
                    {(p.caption || p.kind === "trophy") && <figcaption className="p-3 text-sm">{p.kind === "trophy" && <span className="mr-1 rounded-full px-2 py-0.5 text-[11px] font-bold uppercase text-night" style={{ background: accent }}>Trophy</span>}{p.caption}</figcaption>}
                  </figure>
                ))}
              </div>
            ) : <p className="opacity-60">No highlights posted yet.</p>}
            {team.club_id && <Link href={`/teams/${team.club_id}`} className="mt-6 inline-block rounded-full px-5 py-2.5 text-sm font-bold text-white hover:brightness-110" style={{ background: color }}>Post a photo or video on the team page</Link>}
          </div>
        )}
      </div>
    </div>
  );
}
