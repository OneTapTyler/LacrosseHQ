import { Suspense } from "react";
import RulesText from "@/app/components/RulesText";
import type { Metadata } from "next";
import Link from "next/link";
import TeamView from "./TeamView";
import StatsTable from "./StatsTable";
import type { Totals } from "@/lib/lax";
import { notFound } from "next/navigation";
import { supabaseServer } from "@/lib/supabase";
import { Crest } from "../components/Logo";
import { themeKey } from "@/lib/themes";
import { joinLeague, leaveLeague, cancelRequest, saveRules } from "../leagues/actions";

type P = Promise<{ league: string }>;
type SP = Promise<{ tab?: string; team?: string; view?: string; join?: string; saved?: string }>;
type Team = { id: number; name: string; division: string | null; club_id: number | null; retired_at: string | null; wins: number; losses: number; ties: number; goals_for: number; goals_against: number };
type Game = { id: number; game_date: string; game_time: string | null; field: string | null; home_team_id: number; away_team_id: number; home_score: number | null; away_score: number | null; note: string | null; status?: string };
type Player = Totals & { id: number; team_id: number | null; name: string; number: string | null; position: string | null };
type Park = { name: string; address: string; fields?: string[] };

const TABS = [["home", "Home"], ["standings", "Standings"], ["schedule", "Schedule"], ["teams", "Teams"], ["stats", "Stats"], ["fields", "Fields"], ["rules", "Rules"]] as const;

async function findLeague(key: string) {
  const supabase = await supabaseServer();
  const q = () => supabase.from("leagues").select("*");
  // Web address first; an all-number key can also be a league id
  let data = (await q().eq("slug", key.toLowerCase()).maybeSingle()).data;
  if (!data && /^\d+$/.test(key)) data = (await q().eq("id", key).maybeSingle()).data;
  return data;
}

export async function generateMetadata({ params }: { params: P }): Promise<Metadata> {
  const league = await findLeague((await params).league);
  return { title: league ? `${league.name} | Lacrosse HQ` : "Not found | Lacrosse HQ" };
}

const gp = (t: Team) => t.wins + t.losses + t.ties;
const pctN = (t: Team) => (gp(t) ? (t.wins + t.ties / 2) / gp(t) : 0);
const pct = (t: Team) => (gp(t) ? pctN(t).toFixed(3).replace(/^0/, "") : ".000");
const fmtDate = (d: string, opts: Intl.DateTimeFormatOptions) => new Date(d + "T12:00:00").toLocaleDateString("en-US", opts);
const byDivision = (teams: Team[], order: string[] = []) => {
  const m = new Map<string, Team[]>();
  for (const t of teams) { const k = t.division || "League"; m.set(k, [...(m.get(k) ?? []), t]); }
  for (const list of m.values()) list.sort((a, b) => pctN(b) - pctN(a) || (b.goals_for - b.goals_against) - (a.goals_for - a.goals_against));
  const rank = (k: string) => { const i = order.indexOf(k); return i < 0 ? order.length : i; };
  return [...m.entries()].sort((a, b) => rank(a[0]) - rank(b[0]));
};

function StandingsTable({ name, teams, color, compact }: { name: string; teams: Team[]; color: string; compact?: boolean }) {
  const lead = teams[0];
  const gb = (t: Team) => { const g = ((lead.wins - t.wins) + (t.losses - lead.losses)) / 2; return g === 0 ? "-" : g.toFixed(1).replace(/\.0$/, ""); };
  return (
    <div className="lt-card lt-stats border overflow-hidden">
      <h3 className="px-4 py-3 lt-h font-display font-extrabold text-lg border-b-4" style={{ borderColor: color }}>{name}</h3>
      <table className="w-full text-sm tabular-nums">
        <thead className="lt-th text-xs"><tr>
          <th scope="col" className="text-left px-4 py-2 font-semibold">Team</th>
          {["W", "L", "T", "PCT", "BACK", ...(compact ? [] : ["GF", "GA", "DIFF"])].map((h) => <th key={h} scope="col" className="px-2 py-2 font-semibold text-right">{h}</th>)}
        </tr></thead>
        <tbody>
          {teams.map((t, i) => (
            <tr key={t.id} className="border-t border-ink/5">
              <td className="px-4 py-2.5 font-semibold"><span className="inline-block w-5 text-ink/40">{i + 1}</span>{t.club_id ? <Link href={`/teams/${t.club_id}`} className="hover:underline">{t.name}</Link> : t.name}</td>
              <td className="px-2 text-right">{t.wins}</td><td className="px-2 text-right">{t.losses}</td><td className="px-2 text-right">{t.ties}</td>
              <td className="lt-num px-2 text-right font-semibold">{pct(t)}</td><td className="px-2 text-right text-ink/60">{gb(t)}</td>
              {!compact && <><td className="px-2 text-right">{t.goals_for}</td><td className="px-2 text-right">{t.goals_against}</td>
                <td className={`px-2 pr-4 text-right font-semibold ${t.goals_for - t.goals_against >= 0 ? "text-green-700" : "text-cardinal"}`}>{t.goals_for - t.goals_against > 0 ? "+" : ""}{t.goals_for - t.goals_against}</td></>}
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  );
}

function ScheduleList({ games, teamName, path }: { games: Game[]; teamName: (id: number) => string; path?: string }) {
  const days = new Map<string, Game[]>();
  for (const g of games) days.set(g.game_date, [...(days.get(g.game_date) ?? []), g]);
  if (!games.length) return <p className="text-ink/60">No games on the schedule yet.</p>;
  return (
    <div className="space-y-8">
      {[...days.entries()].map(([d, list]) => (
        <section key={d}>
          <h3 className="lt-h font-display font-extrabold text-xl">{fmtDate(d, { weekday: "long", month: "long", day: "numeric" })}</h3>
          <ul className="mt-3 lt-card lt-divide border">
            {list.map((g) => (
              <li key={g.id} className="px-4 py-3 grid gap-1 sm:grid-cols-[1fr_auto] sm:items-center">
                <div>
                  <p className="font-semibold">{teamName(g.away_team_id)} <span className="text-ink/40 font-normal">at</span> {teamName(g.home_team_id)}
                    {g.home_score !== null && <span className="ml-2 tabular-nums">{g.away_score}-{g.home_score}</span>}
                    {g.status === "live" && <span className="ml-2 inline-flex items-center gap-1 rounded-full bg-cardinal px-2 py-0.5 text-xs font-bold text-white align-middle">LIVE</span>}
                    {path && g.status && g.status !== "scheduled" && <Link href={`${path}/book/${g.id}`} className="ml-3 text-sm font-semibold underline">Game sheet</Link>}</p>
                  {g.note && <p className="text-sm text-cardinal">{g.note}</p>}
                </div>
                <p className="text-sm text-ink/60 sm:text-right">{[g.game_time, g.field].filter(Boolean).join(", ") || "Time and field TBA"}</p>
              </li>
            ))}
          </ul>
        </section>
      ))}
    </div>
  );
}

async function LeagueSite({ params, searchParams }: { params: P; searchParams: SP }) {
  const league = await findLeague((await params).league);
  if (!league) notFound();
  const { tab = "home", team: teamParam, view, join, saved } = await searchParams;
  const supabase = await supabaseServer();
  const [{ data: teams }, { data: games }, { data: players }, { data: members }, { data: { user } }] = await Promise.all([
    supabase.from("league_teams").select("*").eq("league_id", league.id).order("name"),
    supabase.from("league_games").select("*").eq("league_id", league.id).order("game_date").order("game_time", { nullsFirst: false }),
    supabase.from("roster_players").select("*").eq("league_id", league.id),
    supabase.from("league_members").select("user_id, role").eq("league_id", league.id),
    supabase.auth.getUser(),
  ]);
  const ALL = (teams ?? []) as Team[]; const sel = Number(teamParam) || 0;
  const { data: attRows } = tab === "teams" && sel ? await supabase.from("player_attendance").select("roster_player_id, team_id, games_played, team_games").eq("team_id", sel) : { data: [] };
  const attendance = (attRows ?? []) as { roster_player_id: number; team_id: number; games_played: number; team_games: number }[]; const T = ALL.filter((t) => !t.retired_at); const G = (games ?? []) as Game[]; const R = (players ?? []) as Player[];
  const names = new Map(ALL.map((t) => [t.id, t.name])); const teamName = (id: number) => names.get(id) ?? "TBA"; const teamNames = Object.fromEntries(names) as Record<number, string>;
  const joined = !!user && (members ?? []).some((m) => m.user_id === user.id);
  const { data: myRequest } = user
    ? await supabase.from("team_requests").select("id, team_id, status").eq("league_id", league.id).eq("user_id", user.id).order("created_at", { ascending: false }).limit(1).maybeSingle()
    : { data: null };
  const staff = { runs: false, keeps: false };
  if (user) {
    const [{ data: runs }, { data: mgr }] = await Promise.all([
      supabase.rpc("can_run_league", { lid: league.id }),
      supabase.from("team_managers").select("team_id").eq("user_id", user.id).in("team_id", T.map((t) => t.id).concat(0)),
    ]);
    staff.runs = !!runs; staff.keeps = !!mgr?.length;
  }
  const color = league.primary_color || "#1f4fbf"; const accent = league.accent_color || "#e8243c";
  const path = `/${league.slug ?? league.id}`;
  const parks = (league.fields ?? []) as Park[];
  const today = new Date().toISOString().slice(0, 10);
  const upcoming = G.filter((g) => g.game_date >= today);
  const nextDay = (upcoming[0] ?? G[G.length - 1])?.game_date;
  const active = TABS.some(([k]) => k === tab) ? tab : "home";

  return (
    <div data-lt={themeKey(league.theme)} className="min-h-screen" style={{ "--lc": color, "--la": accent } as React.CSSProperties}>
      {/* League header in the league's own colors */}
      <header className="lt-header text-white pt-[72px]">
        <div className="h-1.5" style={{ background: accent }} />
        <div className="max-w-6xl mx-auto px-5 py-10 flex flex-col sm:flex-row sm:items-center gap-6">
          {league.logo_url
            // eslint-disable-next-line @next/next/no-img-element
            ? <img src={league.logo_url} alt={`${league.name} logo`} className="size-28 sm:size-32 rounded-2xl object-cover bg-white ring-4 ring-white/15" />
            : <div className="size-28 rounded-2xl bg-white grid place-items-center lt-h font-display font-extrabold text-4xl" style={{ color }}>{league.name.slice(0, 3)}</div>}
          <div className="flex-1 min-w-0">
            <h1 className="lt-h font-display font-extrabold text-4xl sm:text-6xl leading-[.95]">{league.name}</h1>
            <p className="mt-2 text-white/75 text-lg">{league.tagline || `${league.city}, ${league.state}`}{league.play_day ? `. ${league.game_nights || league.play_day}.` : ""}</p>
          </div>
          <div className="flex flex-col items-start sm:items-end gap-2">
            {joined ? (
              <form action={leaveLeague} className="flex items-center gap-3">
                <input type="hidden" name="league_id" value={league.id} /><input type="hidden" name="path" value={path} />
                <span className="rounded-full bg-white text-ink font-bold px-5 py-2.5">You&apos;re in this league</span>
                <button className="text-white/70 underline text-sm">Leave</button>
              </form>
            ) : myRequest?.status === "pending" ? (
              <form action={cancelRequest} className="flex flex-col items-start sm:items-end gap-1">
                <input type="hidden" name="request_id" value={myRequest.id} /><input type="hidden" name="path" value={path} />
                <span className="rounded-full bg-white text-ink font-bold px-5 py-2.5">Waiting on the {teamName(myRequest.team_id)} manager</span>
                <button className="text-white/70 underline text-sm">Cancel request</button>
              </form>
            ) : (
              <form action={joinLeague} className="flex flex-col sm:flex-row items-stretch sm:items-center gap-2">
                <input type="hidden" name="league_id" value={league.id} /><input type="hidden" name="path" value={path} />
                {user && T.length > 0 && (
                  <label><span className="sr-only">Which team do you play for?</span>
                    <select name="team_id" required defaultValue="" autoFocus={join === "pick"} className="rounded-full bg-white text-ink font-semibold px-4 py-3">
                      <option value="" disabled>Which team do you play for?</option>
                      {[...T].sort((a, b) => a.name.localeCompare(b.name)).map((t) => <option key={t.id} value={t.id}>{t.name}</option>)}
                    </select></label>
                )}
                <button className="rounded-full font-bold px-6 py-3 text-white hover:brightness-110" style={{ background: accent }}>{!user ? "Create a profile to join" : T.length ? "Ask to join" : "Join this league"}</button>
                {myRequest?.status === "declined" && <span className="text-sm text-white/75">Your last request was declined. You can pick a team and ask again.</span>}
              </form>
            )}
            {(staff.runs || staff.keeps) && (
              <div className="flex flex-wrap gap-2">
                <Link href={`${path}/score`} className="inline-flex items-center gap-2 rounded-full bg-white/15 px-4 py-2 text-sm font-bold hover:bg-white/25"><span className="size-2 rounded-full bg-cardinal" aria-hidden="true" />Scoreboard and game sheet</Link>
                <Link href={`${path}/manage`} className="rounded-full bg-white/15 px-4 py-2 text-sm font-bold hover:bg-white/25">{staff.runs ? "Schedule and managers" : "Day passes"}</Link>
                {staff.runs && <Link href={`${path}/settings`} className="inline-flex items-center gap-2 rounded-full bg-white text-night px-4 py-2 text-sm font-bold hover:bg-gold hover:text-white"><svg aria-hidden="true" viewBox="0 0 24 24" className="size-5" fill="none" stroke="currentColor" strokeWidth="2"><circle cx="12" cy="12" r="3"/><path d="M19.4 15a1.7 1.7 0 0 0 .3 1.8l.1.1a2 2 0 1 1-2.8 2.8l-.1-.1a1.7 1.7 0 0 0-1.8-.3 1.7 1.7 0 0 0-1 1.5V21a2 2 0 1 1-4 0v-.1a1.7 1.7 0 0 0-1.1-1.5 1.7 1.7 0 0 0-1.8.3l-.1.1a2 2 0 1 1-2.8-2.8l.1-.1a1.7 1.7 0 0 0 .3-1.8 1.7 1.7 0 0 0-1.5-1H3a2 2 0 1 1 0-4h.1a1.7 1.7 0 0 0 1.5-1.1 1.7 1.7 0 0 0-.3-1.8l-.1-.1a2 2 0 1 1 2.8-2.8l.1.1a1.7 1.7 0 0 0 1.8.3H9a1.7 1.7 0 0 0 1-1.5V3a2 2 0 1 1 4 0v.1a1.7 1.7 0 0 0 1 1.5 1.7 1.7 0 0 0 1.8-.3l.1-.1a2 2 0 1 1 2.8 2.8l-.1.1a1.7 1.7 0 0 0-.3 1.8V9a1.7 1.7 0 0 0 1.5 1H21a2 2 0 1 1 0 4h-.1a1.7 1.7 0 0 0-1.5 1Z"/></svg>Settings</Link>}
              </div>
            )}
            <Link href="/" className="inline-flex items-center gap-2 text-xs text-white/60 hover:text-white"><Crest height={26} />Part of Lacrosse HQ</Link>
          </div>
        </div>
        <nav aria-label="League sections" className="bg-black/20">
          <div className="max-w-6xl mx-auto px-5 flex gap-1 overflow-x-auto">
            {TABS.map(([k, label]) => (
              <Link key={k} href={k === "home" ? path : `${path}?tab=${k}`} aria-current={active === k ? "page" : undefined}
                className={`px-4 py-3.5 text-sm font-semibold whitespace-nowrap border-b-[3px] ${active === k ? "text-white" : "text-white/60 border-transparent hover:text-white"}`}
                style={active === k ? { borderColor: accent } : undefined}>{label}</Link>
            ))}
          </div>
        </nav>
      </header>

      <main className="max-w-6xl mx-auto px-5 py-10 min-h-[50vh]">
        {active === "home" && (
          <div className="grid gap-10 lg:grid-cols-[1.5fr_1fr] [&>*]:min-w-0">
            <div className="space-y-10 min-w-0">
              {league.news && <section className="lt-card border border-l-8 p-5" style={{ borderColor: accent }}><h2 className="lt-h font-display font-extrabold text-xl">League news</h2><p className="mt-1 whitespace-pre-line">{league.news}</p></section>}
              <section>
                <div className="flex items-baseline justify-between"><h2 className="lt-h font-display font-extrabold text-2xl">{upcoming.length ? "Next up" : "Latest games"}</h2>
                  <Link href={`${path}?tab=schedule`} className="text-sm font-semibold underline">Full schedule</Link></div>
                <div className="mt-4"><ScheduleList games={G.filter((g) => g.game_date === nextDay)} teamName={teamName} path={path} /></div>
              </section>
              <section>
                <div className="flex items-baseline justify-between"><h2 className="lt-h font-display font-extrabold text-2xl">Points leaders</h2>
                  <Link href={`${path}?tab=stats`} className="text-sm font-semibold underline">All stats</Link></div>
                <div className="mt-4"><StatsTable players={R} teams={teamNames} limit={5} /></div>
              </section>
            </div>
            <aside className="space-y-6">
              {byDivision(T, league.divisions ?? []).map(([d, list]) => <StandingsTable key={d} name={d === "League" ? "Standings" : `${d} Division`} teams={list} color={accent} compact />)}
              <section className="lt-card border p-5">
                <h2 className="lt-h font-display font-extrabold text-xl">About the league</h2>
                <p className="mt-2 text-ink/75">{league.description}</p>
                {league.facebook_url && <a href={league.facebook_url} target="_blank" rel="noopener" className="mt-4 inline-block rounded-full bg-[#1877f2] text-white font-semibold px-5 py-2.5">Join the Facebook group</a>}
                {league.contact_email && <p className="mt-3 text-sm">Contact: <a className="underline" href={`mailto:${league.contact_email}`}>{league.contact_email}</a></p>}
              </section>
            </aside>
          </div>
        )}

        {active === "standings" && <div className="grid gap-6 lg:grid-cols-2">{byDivision(T, league.divisions ?? []).map(([d, list]) => <StandingsTable key={d} name={d === "League" ? "Standings" : `${d} Division`} teams={list} color={accent} />)}</div>}

        {active === "schedule" && <ScheduleList games={G} teamName={teamName} path={path} />}

        {active === "teams" && (() => {
          const selected = T.find((t) => String(t.id) === teamParam);
          if (selected) {
            return <TeamView team={selected} teams={T} games={G} players={R} att={attendance.filter((x) => x.team_id === selected.id)} path={path} view={view} color={color} accent={accent} />;
          }
          return (
            <div className="space-y-10">
              {byDivision(T, league.divisions ?? []).map(([d, list]) => (
                <section key={d}>
                  <h2 className="lt-h font-display font-extrabold text-2xl">{d === "League" ? "Teams" : `${d} Division`}</h2>
                  <ul className="mt-4 grid gap-3 sm:grid-cols-2 lg:grid-cols-3">
                    {[...list].sort((a, b) => a.name.localeCompare(b.name)).map((t) => (
                      <li key={t.id}><Link href={`${path}?tab=teams&team=${t.id}#team`} className="lt-card lt-hover border flex items-center justify-between px-5 py-4">
                        <span className="lt-h font-display font-extrabold text-lg">{t.name}</span><span className="tabular-nums text-ink/60">{t.wins}-{t.losses}{t.ties ? `-${t.ties}` : ""}</span></Link></li>
                    ))}
                  </ul>
                </section>
              ))}
            </div>
          );
        })()}

        {active === "stats" && <div><h2 className="lt-h font-display font-extrabold text-3xl mb-4">Player stats</h2><StatsTable players={R} teams={teamNames} /></div>}

        {active === "rules" && (
          <div className={staff.runs ? "grid gap-8 lg:grid-cols-[1.4fr_1fr]" : "max-w-4xl"}>
            <section className="lt-card border p-6">
              <h2 className="lt-h font-display font-extrabold text-3xl">League rules</h2>
              {league.rules ? <RulesText text={league.rules} accent={color} />
                : <p className="mt-3 text-ink/60">The commissioner hasn&apos;t posted the rules yet.</p>}
            </section>
            {staff.runs && (
              <form action={saveRules} className="lt-card border p-6 space-y-3 h-fit">
                <input type="hidden" name="league_id" value={league.id} /><input type="hidden" name="path" value={path} />
                <label className="block"><span className="lt-h font-display font-extrabold text-xl">Edit the rules</span>
                  <span className="block text-sm text-ink/60">Only you (the commissioner) and Lacrosse HQ admins see this box. Start each rule on its own line. Tip: start a line with # for a section, ## for a rule title, and - for a bullet.</span>
                  <textarea name="rules" defaultValue={league.rules ?? ""} rows={18} maxLength={20000} className="mt-2 w-full rounded-lg border border-ink/20 p-3 font-sans" placeholder={"1. Three 20-minute periods, running clock until the last 2 minutes.\n2. 30-second shot clock.\n3. Ties after regulation go to a 5-minute sudden-death OT."} /></label>
                {saved && <p role="status" className={`text-sm font-semibold ${saved === "yes" ? "text-green-700" : "text-cardinal"}`}>{saved === "yes" ? "Rules saved." : "The rules couldn't be saved."}</p>}
                <button className="rounded-full font-bold px-6 py-3 text-white" style={{ background: color }}>Save rules</button>
              </form>
            )}
          </div>
        )}

        {active === "fields" && (
          <div className="grid gap-4 md:grid-cols-2">
            {parks.length ? parks.map((p) => (
              <section key={p.name} className="lt-card border p-5">
                <h2 className="lt-h font-display font-extrabold text-xl">{p.name}</h2>
                <p className="text-ink/70">{p.address}</p>
                {!!p.fields?.length && <ul className="mt-3 text-sm text-ink/70 list-disc pl-5">{p.fields.map((f) => <li key={f}>{f}</li>)}</ul>}
                <a href={`https://maps.google.com/?q=${encodeURIComponent(p.address)}`} target="_blank" rel="noopener" className="mt-4 inline-block text-sm font-semibold underline">Directions</a>
              </section>
            )) : <p className="text-ink/60">No fields listed yet.</p>}
          </div>
        )}
      </main>
    </div>
  );
}

export default function LeaguePage({ params, searchParams }: { params: P; searchParams: SP }) {
  return <Suspense fallback={<div className="h-96 bg-royal" />}><LeagueSite params={params} searchParams={searchParams} /></Suspense>;
}
