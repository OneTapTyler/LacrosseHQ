import Link from "next/link";
import { notFound } from "next/navigation";
import { supabaseServer } from "@/lib/supabase";
import { points, shotPct, foPct, savePct, isGoalie } from "@/lib/lax";
import { findSpots, careerLog, sumLines, type Line, type LogRow, type League, type Spot } from "@/lib/career";

type Profile = { id: string; display_name: string; position: string | null; shoots: string | null; hometown: string | null; jersey_number: string | null };

const short = (d: string) => new Date(`${d}T12:00:00`).toLocaleDateString("en-US", { month: "short", day: "numeric" });
const tint = (l: League | null) => l?.primary_color ?? "#0b1f4d";

/** Column set used by every stat table on the page. */
const COLS: { k: string; label: string; title: string; v: (s: Line) => number; show: (s: Line) => string; low?: boolean; rate?: boolean }[] = [
  { k: "g", label: "GP", title: "Games played", v: (s) => s.g, show: (s) => String(s.g) },
  { k: "goals", label: "G", title: "Goals", v: (s) => s.goals, show: (s) => String(s.goals) },
  { k: "assists", label: "A", title: "Assists", v: (s) => s.assists, show: (s) => String(s.assists) },
  { k: "pts", label: "PTS", title: "Points", v: points, show: (s) => String(points(s)) },
  { k: "ppg", label: "P/G", title: "Points per game", v: (s) => (s.g ? points(s) / s.g : 0), show: (s) => (s.g ? (points(s) / s.g).toFixed(1) : "-"), rate: true },
  { k: "shots", label: "SH", title: "Shots", v: (s) => s.shots, show: (s) => String(s.shots) },
  { k: "shp", label: "SH%", title: "Shooting percentage", v: (s) => (s.shots ? s.goals / s.shots : 0), show: shotPct, rate: true },
  { k: "gb", label: "GB", title: "Ground balls", v: (s) => s.ground_balls, show: (s) => String(s.ground_balls) },
  { k: "ct", label: "CT", title: "Caused turnovers", v: (s) => s.caused_turnovers, show: (s) => String(s.caused_turnovers) },
  { k: "to", label: "TO", title: "Turnovers", v: (s) => s.turnovers, show: (s) => String(s.turnovers), low: true },
  { k: "fo", label: "FO", title: "Faceoffs won-taken", v: (s) => s.faceoffs_won, show: (s) => (s.faceoffs_taken ? `${s.faceoffs_won}-${s.faceoffs_taken}` : "-") },
  { k: "fop", label: "FO%", title: "Faceoff percentage", v: (s) => (s.faceoffs_taken ? s.faceoffs_won / s.faceoffs_taken : 0), show: foPct, rate: true },
  { k: "pim", label: "PIM", title: "Penalty minutes", v: (s) => s.penalty_minutes, show: (s) => String(s.penalty_minutes), low: true },
];
const GOALIE: typeof COLS = [
  { k: "sv", label: "SV", title: "Saves", v: (s) => s.saves, show: (s) => String(s.saves) },
  { k: "ga", label: "GA", title: "Goals against", v: (s) => s.goals_against, show: (s) => String(s.goals_against), low: true },
  { k: "svp", label: "SV%", title: "Save percentage", v: (s) => (s.saves + s.goals_against ? s.saves / (s.saves + s.goals_against) : 0), show: savePct, rate: true },
  { k: "gaa", label: "GAA", title: "Goals against per game", v: (s) => (s.g ? s.goals_against / s.g : 0), show: (s) => (s.g ? (s.goals_against / s.g).toFixed(2) : "-"), low: true, rate: true },
];

function SectionHead({ id, title, note }: { id: string; title: string; note?: string }) {
  return (
    <div className="flex flex-wrap items-end justify-between gap-x-6 gap-y-1 border-b-[3px] border-ink pb-2">
      <h2 id={id} className="font-display font-black uppercase text-3xl sm:text-4xl leading-none tracking-tight">{title}</h2>
      {note && <p className="text-xs font-semibold uppercase tracking-wider text-ink/50">{note}</p>}
    </div>
  );
}

const th = "px-2 py-2 text-right font-bold";
const LOGCOLS: [string, (s: Line) => number][] = [
  ["G", (s) => s.goals], ["A", (s) => s.assists], ["PTS", points], ["SH", (s) => s.shots], ["GB", (s) => s.ground_balls], ["CT", (s) => s.caused_turnovers],
  ["TO", (s) => s.turnovers], ["FOW", (s) => s.faceoffs_won], ["FOL", (s) => s.faceoffs_taken - s.faceoffs_won], ["PIM", (s) => s.penalty_minutes], ["SV", (s) => s.saves], ["GA", (s) => s.goals_against],
];
const td = "px-2 py-1.5 text-right";

/** One stat table with labeled rows. Best value in each column gets bolded when there is more than one league row. */
function StatTable({ caption, lead, rows, total, bold = false, cols = COLS }: {
  caption: string; lead: string[]; bold?: boolean; cols?: typeof COLS;
  rows: { key: string; cells: React.ReactNode[]; s: Line; hot?: boolean }[];
  total?: { cells: React.ReactNode[]; s: Line };
}) {
  const COLS = cols;
  const best = new Map<string, number>();
  if (bold && rows.length > 1) for (const c of COLS) {
    const vals = rows.filter((r) => r.s.g > 0).map((r) => c.v(r.s));
    if (vals.length > 1 && Math.max(...vals) - Math.min(...vals) > 1e-9) best.set(c.k, c.low ? Math.min(...vals) : Math.max(...vals));
  }
  return (
    <div className="overflow-x-auto border border-ink/15 bg-white">
      <table className="w-full min-w-[760px] text-[13px] tabular-nums">
        <caption className="sr-only">{caption}</caption>
        <thead className="bg-[#f1ede2] text-[11px] uppercase tracking-wide text-ink/70">
          <tr>
            {lead.map((h, i) => <th key={h} scope="col" className={`px-2 py-2 text-left font-bold ${i === 0 ? "sticky left-0 z-10 bg-[#f1ede2]" : ""}`}>{h}</th>)}
            {COLS.map((c) => <th key={c.k} scope="col" className={th}><abbr title={c.title} className="no-underline">{c.label}</abbr></th>)}
          </tr>
        </thead>
        <tbody>
          {rows.map((r) => (
            <tr key={r.key} className={`group border-t border-ink/10 ${r.hot ? "bg-[#fdf0c4]" : "bg-white even:bg-[#f8f6f0]"}`}>
              {r.cells.map((c, i) => <td key={i} className={`px-2 py-1.5 text-left whitespace-nowrap ${i === 0 ? `sticky left-0 z-10 ${r.hot ? "bg-[#fdf0c4]" : "bg-white group-even:bg-[#f8f6f0]"}` : ""}`}>{c}</td>)}
              {COLS.map((c) => {
                const isBest = best.has(c.k) && r.s.g > 0 && Math.abs(c.v(r.s) - best.get(c.k)!) < 1e-9;
                return <td key={c.k} className={`${td} ${isBest ? "font-black" : ""} ${c.rate ? "text-ink" : "text-ink/85"}`}>{c.show(r.s)}</td>;
              })}
            </tr>
          ))}
        </tbody>
        {total && (
          <tfoot>
            <tr className="border-t-2 border-ink bg-[#f1ede2] font-black">
              {total.cells.map((c, i) => <td key={i} className={`px-2 py-2 text-left whitespace-nowrap ${i === 0 ? "sticky left-0 z-10 bg-[#f1ede2]" : ""}`}>{c}</td>)}
              {COLS.map((c) => <td key={c.k} className="px-2 py-2 text-right">{c.show(total.s)}</td>)}
            </tr>
          </tfoot>
        )}
      </table>
    </div>
  );
}

const LeagueDot = ({ l, dark = false }: { l: League | null; dark?: boolean }) => <span aria-hidden="true" className={`inline-block size-2.5 shrink-0 rounded-full mr-2 align-middle ring-1 ${dark ? "ring-white/50" : "ring-black/10"}`} style={{ background: tint(l) }} />;

/** How many recent games the log shows before "Show all". */
const LOG_SHORT = 10;

export default async function CareerProfile({ spotId, profileId, leagueFilter, fullLog = false, basePath }: { spotId?: number; profileId?: string; leagueFilter?: string; fullLog?: boolean; basePath: string }) {
  const supabase = await supabaseServer();
  const [spots, profileRes, userRes] = await Promise.all([
    findSpots(supabase, { spotId, profileId }),
    profileId ? supabase.from("profiles").select("*").eq("id", profileId).maybeSingle() : Promise.resolve({ data: null }),
    supabase.auth.getUser(),
  ]);
  const profile = (profileRes.data ?? null) as Profile | null;
  if (!spots.length && !profile) notFound();
  const me = userRes.data.user;

  const [log, { data: att }] = await Promise.all([
    careerLog(supabase, spots),
    spots.length ? supabase.from("player_attendance").select("roster_player_id, team_games, games_played").in("roster_player_id", spots.map((s) => s.id)) : Promise.resolve({ data: [] }),
  ]);

  // Leagues he plays in, oldest league first
  const leagueMap = new Map<number, { league: League; spots: Spot[]; rows: LogRow[] }>();
  for (const s of spots) {
    const l = s.league_teams?.leagues; if (!l) continue;
    const e = leagueMap.get(l.id) ?? { league: l, spots: [], rows: [] };
    e.spots.push(s); leagueMap.set(l.id, e);
  }
  for (const r of log) if (r.league) leagueMap.get(r.league.id)?.rows.push(r);
  const leagues = [...leagueMap.values()].sort((a, b) => a.league.id - b.league.id);

  const focus = leagues.find((x) => String(x.league.id) === leagueFilter || x.league.slug === leagueFilter) ?? null;
  const scoped = focus ? focus.rows : log;
  const career = sumLines(log);
  const scope = sumLines(scoped);
  const keeper = isGoalie(career);

  // Who he is
  const main = (focus?.spots[0] ?? spots.find((s) => s.profile_id) ?? spots[0]) as Spot | undefined;
  const name = profile?.display_name ?? main?.name ?? "Player";
  const number = profile?.jersey_number ?? main?.number ?? null;
  const position = profile?.position ?? main?.position ?? null;
  const teams = [...new Map(spots.filter((s) => s.league_teams).map((s) => [s.league_teams!.club_id ?? s.league_teams!.id, s.league_teams!])).values()];
  const madeOf = (att ?? []).reduce((t, a) => ({ g: t.g + (a.games_played ?? 0), of: t.of + (a.team_games ?? 0) }), { g: 0, of: 0 });
  const profileLink = spots.find((s) => s.profile_id)?.profile_id;
  const href = (lid?: number) => (lid ? `${basePath}?league=${lid}` : basePath);
  const logHref = (all: boolean) => {
    const q = new URLSearchParams();
    if (focus) q.set("league", String(focus.league.id));
    if (all) q.set("log", "all");
    const qs = q.toString();
    return `${basePath}${qs ? `?${qs}` : ""}#game-log`;
  };

  // Splits for whatever league is picked
  const chrono = [...scoped].reverse();
  const splits: { key: string; label: string; rows: LogRow[] }[] = [
    { key: "home", label: "Home", rows: scoped.filter((r) => r.home) },
    { key: "away", label: "Away", rows: scoped.filter((r) => !r.home) },
    { key: "w", label: "In wins", rows: scoped.filter((r) => r.res === "W") },
    { key: "l", label: "In losses", rows: scoped.filter((r) => r.res === "L") },
    { key: "l5", label: "Last 5 games", rows: scoped.slice(0, 5) },
    { key: "l10", label: "Last 10 games", rows: scoped.slice(0, 10) },
  ].filter((s) => s.rows.length);

  // Running points total down the game log, oldest to newest
  let run = 0;
  const running = new Map<number, number>();
  for (const r of chrono) { run += points(r.line); running.set(r.game.id, run); }

  const maxPpg = Math.max(0.001, ...leagues.map((x) => { const s = sumLines(x.rows); return s.g ? points(s) / s.g : 0; }));
  const lead = focus ? [{ label: focus.league.name, s: scope }, { label: "All leagues", s: career }] : [{ label: "All leagues", s: career }];
  const shown = fullLog ? scoped : scoped.slice(0, LOG_SHORT);
  const record = scoped.reduce((t, r) => ({ w: t.w + (r.res === "W" ? 1 : 0), l: t.l + (r.res === "L" ? 1 : 0), t: t.t + (r.res === "T" ? 1 : 0) }), { w: 0, l: 0, t: 0 });
  const rec = `${record.w}-${record.l}${record.t ? `-${record.t}` : ""}`;
  const sumKeys: [string, (s: Line) => string | number][] = keeper
    ? [["GP", (s) => s.g], ["SV", (s) => s.saves], ["GA", (s) => s.goals_against], ["SV%", savePct], ["GAA", (s) => (s.g ? (s.goals_against / s.g).toFixed(2) : "-")], ["GB", (s) => s.ground_balls], ["G", (s) => s.goals], ["A", (s) => s.assists], ["PTS", points], ["PIM", (s) => s.penalty_minutes]]
    : [["GP", (s) => s.g], ["G", (s) => s.goals], ["A", (s) => s.assists], ["PTS", points], ["P/G", (s) => (s.g ? (points(s) / s.g).toFixed(1) : "-")], ["SH%", shotPct], ["GB", (s) => s.ground_balls], ["CT", (s) => s.caused_turnovers], ["FO%", foPct], ["PIM", (s) => s.penalty_minutes]];

  return (
    <div className="bg-[#faf8f2] text-ink">
      {/* Nameplate */}
      <header className="relative overflow-hidden bg-night text-white">
        <div aria-hidden="true" className="absolute inset-0 opacity-60" style={{ background: `radial-gradient(120% 90% at 100% 0%, ${tint(focus?.league ?? leagues[0]?.league ?? null)}66, transparent 60%)` }} />
        <div className="relative max-w-6xl mx-auto px-5 pt-36 pb-8">
          <div className="flex items-start gap-5 sm:gap-8">
            <div className="hidden sm:grid shrink-0 place-items-center size-32 border-2 border-white/25 bg-white/5">
              <span className="font-display font-black text-7xl leading-none text-transparent" style={{ WebkitTextStroke: "2px #d7263d" }}>{number ? `#${number}` : "--"}</span>
            </div>
            <div className="min-w-0 flex-1">
              <p className="text-xs font-bold uppercase tracking-[0.2em] text-gold">Player file{number ? <span className="sm:hidden"> · #{number}</span> : null}</p>
              <h1 className="mt-1 font-display font-black uppercase text-5xl sm:text-7xl leading-[.88] tracking-tight">{name}</h1>
              <dl className="mt-4 grid gap-x-8 gap-y-1 text-sm text-white/80 sm:grid-cols-2 max-w-3xl">
                {position && <div><dt className="inline font-bold text-white">Position: </dt><dd className="inline">{position}</dd></div>}
                {profile?.shoots && <div><dt className="inline font-bold text-white">Shoots: </dt><dd className="inline">{profile.shoots === "L" ? "Left" : "Right"}</dd></div>}
                {profile?.hometown && <div><dt className="inline font-bold text-white">Hometown: </dt><dd className="inline">{profile.hometown}</dd></div>}
                {madeOf.of > 0 && <div><dt className="inline font-bold text-white">Shows up: </dt><dd className="inline">{madeOf.g} of {madeOf.of} team games ({Math.round((madeOf.g / madeOf.of) * 100)}%)</dd></div>}
                {teams.length > 0 && (
                  <div className="sm:col-span-2"><dt className="inline font-bold text-white">Teams: </dt>
                    <dd className="inline">{teams.map((t, i) => <span key={t.id}>{i > 0 && ", "}{t.club_id ? <Link href={`/teams/${t.club_id}`} className="underline decoration-white/30 underline-offset-2 hover:decoration-gold">{t.name}</Link> : t.name}</span>)}</dd></div>
                )}
              </dl>
              <div className="mt-4 flex flex-wrap gap-2 text-sm">
                {me && profileId && me.id === profileId && <Link href="/profile" className="border border-white/30 px-3 py-1 font-semibold hover:border-gold">Edit profile</Link>}
                {!profileId && profileLink && <Link href={`/players/${profileLink}`} className="border border-white/30 px-3 py-1 font-semibold hover:border-gold">Account profile</Link>}
                {(() => {
                  const acct = profileId ?? profileLink;
                  if (!acct || me?.id === acct) return null;
                  return <Link href={me ? `/messages/${acct}` : `/login?next=${encodeURIComponent(`/messages/${acct}`)}`} className="bg-gold px-3 py-1 font-bold text-white hover:brightness-110">Message</Link>;
                })()}
              </div>
            </div>
          </div>

          {/* Summary strip: tiles on phones, a scoreboard row on bigger screens */}
          <div className="mt-8 sm:hidden border-t border-white/15 pt-4">
            <p className="text-[11px] font-bold uppercase tracking-widest text-white/50">{lead[0].label}</p>
            <dl className="mt-2 grid grid-cols-5 gap-y-3 text-center tabular-nums">
              {sumKeys.map(([k, f]) => [k, f(lead[0].s)] as [string, string | number]).map(([k, v]) => (
                <div key={k} className="flex flex-col-reverse"><dt className="text-[10px] font-bold uppercase tracking-widest text-white/50">{k}</dt><dd className="font-display font-black text-2xl text-gold leading-none">{v}</dd></div>
              ))}
            </dl>
            {focus && <p className="mt-3 text-xs text-white/60">All leagues: {career.goals} G, {career.assists} A, {points(career)} PTS in {career.g} games</p>}
          </div>
          <div className="mt-8 hidden sm:block overflow-x-auto border-t border-white/15">
            <table className="w-full min-w-[640px] tabular-nums">
              <caption className="sr-only">Summary</caption>
              <thead><tr className="text-[11px] uppercase tracking-widest text-white/50">
                <th scope="col" className="py-2 pr-4 text-left font-bold">Summary</th>
                {sumKeys.map(([h]) => h).map((h) => <th key={h} scope="col" className="px-2 py-2 text-right font-bold">{h}</th>)}
              </tr></thead>
              <tbody>
                {lead.map((row, i) => (
                  <tr key={row.label} className={i === 0 ? "text-gold" : "text-white/60"}>
                    <th scope="row" className={`py-1 pr-4 text-left font-bold whitespace-nowrap ${i === 0 ? "text-white" : ""}`}>{row.label}</th>
                    {sumKeys.map(([k, f]) => <td key={k} className={`px-2 py-1 text-right font-display font-black ${i === 0 ? "text-4xl" : "text-xl"}`}>{f(row.s)}</td>)}
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>

        {/* League picker */}
        {leagues.length > 0 && (
          <nav aria-label="Pick a league" className="relative border-t border-white/10 bg-black/30">
            <ul className="max-w-6xl mx-auto px-5 flex gap-1 overflow-x-auto text-sm font-bold">
              <li><Link href={href()} scroll={false} aria-current={!focus ? "page" : undefined}
                className={`block whitespace-nowrap px-4 py-3 border-b-[3px] ${!focus ? "border-gold text-white" : "border-transparent text-white/60 hover:text-white"}`}>All leagues</Link></li>
              {leagues.map(({ league }) => {
                const on = focus?.league.id === league.id;
                return (
                  <li key={league.id}><Link href={href(league.id)} scroll={false} aria-current={on ? "page" : undefined}
                    className={`flex items-center whitespace-nowrap px-4 py-3 border-b-[3px] ${on ? "text-white" : "border-transparent text-white/60 hover:text-white"}`}
                    style={on ? { borderColor: league.accent_color ?? "#d7263d" } : undefined}><LeagueDot l={league} dark />{league.name}</Link></li>
                );
              })}
            </ul>
          </nav>
        )}
      </header>

      <div className="max-w-6xl mx-auto px-5 py-10 space-y-12">
        {!log.length && <p className="border border-ink/15 bg-white p-6 text-ink/60">No games on the sheet yet. His numbers show up here after his first game is scored.</p>}

        {log.length > 0 && (
          <>
            <section aria-labelledby="std-h">
              <SectionHead id="std-h" title="Season stats" note="Bold = his best mark across leagues" />
              <div className="mt-3">
                <StatTable caption="Stats by league" lead={["League", "Season", "Team"]} bold
                  rows={leagues.map(({ league, spots: ls, rows }) => ({
                    key: String(league.id), s: sumLines(rows), hot: focus?.league.id === league.id,
                    cells: [
                      <Link key="l" href={href(league.id)} scroll={false} className="font-bold hover:underline"><LeagueDot l={league} />{league.name}</Link>,
                      ls[0]?.season ?? "",
                      ls.map((s) => s.league_teams?.name).filter(Boolean).join(", "),
                    ],
                  }))}
                  total={{ s: career, cells: [`Career (${leagues.length} league${leagues.length === 1 ? "" : "s"})`, "", ""] }} />
              </div>
            </section>

            {keeper && (
              <section aria-labelledby="gk-h">
                <SectionHead id="gk-h" title="Goaltending" />
                <div className="mt-3">
                  <StatTable caption="Goaltending by league" lead={["League", "Season", "Team"]} cols={GOALIE}
                    rows={leagues.map(({ league, spots: ls, rows }) => ({ key: String(league.id), s: sumLines(rows), hot: focus?.league.id === league.id,
                      cells: [<span key="l" className="font-bold"><LeagueDot l={league} />{league.name}</span>, ls[0]?.season ?? "", ls.map((x) => x.league_teams?.name).filter(Boolean).join(", ")] }))}
                    total={{ s: career, cells: ["Career", "", ""] }} />
                </div>
              </section>
            )}

            {leagues.length > 1 && (
              <section aria-labelledby="cmp-h">
                <SectionHead id="cmp-h" title="League vs league" note="Points per game, with goals and assists per game" />
                <ul className="mt-4 space-y-3">
                  {leagues.map(({ league, rows }) => {
                    const s = sumLines(rows);
                    const ppg = s.g ? points(s) / s.g : 0;
                    return (
                      <li key={league.id} className="grid grid-cols-[minmax(0,9rem)_1fr] sm:grid-cols-[14rem_1fr_16rem] items-center gap-x-4 gap-y-1">
                        <Link href={href(league.id)} scroll={false} className="truncate text-sm font-bold hover:underline"><LeagueDot l={league} />{league.name}</Link>
                        <div className="relative h-7 bg-ink/[0.06]" role="img" aria-label={`${ppg.toFixed(1)} points per game`}>
                          <div className="absolute inset-y-0 left-0" style={{ width: `${(ppg / maxPpg) * 100}%`, background: tint(league) }} />
                          <span className="absolute inset-y-0 left-2 flex items-center font-display font-black text-lg text-white drop-shadow">{ppg.toFixed(1)}</span>
                        </div>
                        <p className="col-start-2 sm:col-start-auto text-xs sm:text-sm text-ink/70 tabular-nums">
                          <b className="text-ink">{s.g ? (s.goals / s.g).toFixed(1) : "0"}</b> G/G · <b className="text-ink">{s.g ? (s.assists / s.g).toFixed(1) : "0"}</b> A/G · <b className="text-ink">{shotPct(s)}</b> SH%
                        </p>
                      </li>
                    );
                  })}
                </ul>
              </section>
            )}

            <section aria-labelledby="spl-h">
              <SectionHead id="spl-h" title="Splits" note={focus ? focus.league.name : "All leagues"} />
              <div className="mt-3">
                <StatTable caption="Splits" lead={["Split"]} cols={keeper ? [COLS[0], ...GOALIE] : COLS}
                  rows={splits.map((sp) => ({ key: sp.key, s: sumLines(sp.rows), cells: [<span key="s" className="font-bold">{sp.label}</span>] }))} />
              </div>
            </section>

            <section id="game-log" aria-labelledby="log-h" className="scroll-mt-28">
              <SectionHead id="log-h" title="Game log" note={`${focus ? focus.league.name : "All leagues"} · ${scoped.length} games · ${rec}`} />
              <p className="mt-2 text-sm text-ink/60">{shown.length < scoped.length ? `His last ${shown.length} games. ` : ""}Tap a date to see everything he did in that game. Total is his running points total through that game.</p>
              <div className="mt-3 overflow-x-auto border border-ink/15 bg-white">
                <table className="w-full min-w-[900px] text-[13px] tabular-nums">
                  <caption className="sr-only">Game log</caption>
                  <thead className="bg-[#f1ede2] text-[11px] uppercase tracking-wide text-ink/70">
                    <tr>
                      {["Rk", "Date", ...(focus ? [] : ["League"]), "Tm", "", "Opp", "Rslt"].map((h, i) => <th key={i} scope="col" className={`px-2 py-2 text-left font-bold ${h === "Date" ? "sticky left-0 z-10 bg-[#f1ede2]" : ""}`}>{h}</th>)}
                      {LOGCOLS.map(([h]) => <th key={h} scope="col" className={th}>{h}</th>)}
                      <th scope="col" className={th}>Total</th>
                    </tr>
                  </thead>
                  <tbody>
                    {shown.map((r, i) => (
                      <tr key={r.game.id} className="group border-t border-ink/10 bg-white even:bg-[#f8f6f0]">
                        <td className="px-2 py-1.5 text-ink/40">{scoped.length - i}</td>
                        <td className="sticky left-0 z-10 bg-white group-even:bg-[#f8f6f0] px-2 py-1.5 whitespace-nowrap">
                          <Link href={`/players/${r.spot.id}/games/${r.game.id}`} className="font-bold text-royal hover:underline">{short(r.game.game_date)}</Link>
                        </td>
                        {!focus && <td className="px-2 py-1.5 whitespace-nowrap"><LeagueDot l={r.league} />{r.league?.name}</td>}
                        <td className="px-2 py-1.5 whitespace-nowrap">{r.spot.league_teams?.name}</td>
                        <td className="px-1 py-1.5 text-ink/50">{r.home ? "" : "@"}</td>
                        <td className="px-2 py-1.5 whitespace-nowrap">{r.opp}</td>
                        <td className={`px-2 py-1.5 whitespace-nowrap font-bold ${r.res === "W" ? "text-green-700" : r.res === "L" ? "text-cardinal" : "text-ink/60"}`}>
                          {r.res ? `${r.res} ${r.us}-${r.them}` : "Live"}
                        </td>
                        {LOGCOLS.map(([h, f]) => { const v = f(r.line); return (
                          <td key={h} className={`${td} ${v === 0 ? "text-ink/35" : ""} ${h === "G" && v > 0 ? "font-black" : ""}`}>{v}</td>
                        ); })}
                        <td className={`${td} font-semibold`}>{running.get(r.game.id)}</td>
                      </tr>
                    ))}
                  </tbody>
                  <tfoot>
                    <tr className="border-t-2 border-ink bg-[#f1ede2] font-black">
                      <td className="px-2 py-2" />
                      <td className="sticky left-0 z-10 bg-[#f1ede2] px-2 py-2 whitespace-nowrap">{shown.length < scoped.length ? `All ${scoped.length}` : `${scoped.length} games`}</td>
                      <td colSpan={focus ? 4 : 5} className="px-2 py-2">{rec}</td>
                      {LOGCOLS.map(([h, f]) => <td key={h} className="px-2 py-2 text-right">{f(scope)}</td>)}
                      <td className="px-2 py-2 text-right">{points(scope)}</td>
                    </tr>
                  </tfoot>
                </table>
              </div>
              {scoped.length > LOG_SHORT && (
                <div className="mt-3 text-center">
                  <Link href={logHref(!fullLog)} className="inline-block border border-ink/25 bg-white px-5 py-2 text-sm font-bold hover:border-ink">
                    {fullLog ? `Show last ${LOG_SHORT} only` : `Show all ${scoped.length} games`}
                  </Link>
                </div>
              )}
            </section>
          </>
        )}
      </div>
    </div>
  );
}

