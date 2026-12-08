import { Suspense } from "react";
import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { supabaseServer } from "@/lib/supabase";
import { points, type Totals } from "@/lib/lax";
import TeamPostComposer from "@/app/components/team/TeamPostComposer";
import TeamLogoButton from "@/app/components/team/TeamLogoButton";
import { deleteTeamPost, saveTeamInfo, linkTeam } from "@/app/teams/actions";

type P = Promise<{ id: string }>;
type SP = Promise<{ saved?: string; error?: string; linked?: string; edit?: string }>;
type League = { id: number; name: string; slug: string | null; kind: string; primary_color: string | null; city: string | null; state: string | null };
type Stint = { id: number; name: string; division: string | null; wins: number; losses: number; ties: number; goals_for: number; goals_against: number; retired_at: string | null; league_id: number; leagues: League | null };
type Player = Totals & { id: number; team_id: number; profile_id: string | null; name: string; number: string | null; position: string | null };
type Game = { id: number; league_id: number; game_date: string; home_team_id: number; away_team_id: number; home_score: number | null; away_score: number | null };
type Post = { id: number; user_id: string; kind: string; media_url: string; media_type: string; caption: string | null; created_at: string };

const pct = (w: number, l: number, t = 0) => (w + l + t ? ((w + t / 2) / (w + l + t)).toFixed(3).replace(/^0/, "") : ".000");
const wlt = (w: number, l: number, t = 0) => `${w}-${l}${t ? `-${t}` : ""}`;
const leagueHref = (l: League) => `/${l.slug ?? l.id}`;
const fmt = (d: string) => new Date(d.length === 10 ? d + "T12:00:00" : d).toLocaleDateString("en-US", { month: "short", day: "numeric", year: "numeric" });

export async function generateMetadata({ params }: { params: P }): Promise<Metadata> {
  const supabase = await supabaseServer();
  const { data } = await supabase.from("clubs").select("name").eq("id", Number((await params).id) || 0).maybeSingle();
  return { title: data ? `${data.name} | Lacrosse HQ` : "Team not found | Lacrosse HQ" };
}

function Media({ p, className }: { p: Post; className: string }) {
  return p.media_type === "video"
    ? <video src={p.media_url} controls playsInline preload="metadata" className={className} />
    // eslint-disable-next-line @next/next/no-img-element
    : <img src={p.media_url} alt={p.caption ?? "Team photo"} loading="lazy" className={className} />;
}

async function Team({ params, searchParams }: { params: P; searchParams: SP }) {
  const clubId = Number((await params).id);
  if (!clubId) notFound();
  const sp = await searchParams;
  const supabase = await supabaseServer();
  const [{ data: club }, { data: stintRows }, { data: postRows }, { data: { user } }] = await Promise.all([
    supabase.from("clubs").select("*").eq("id", clubId).maybeSingle(),
    supabase.from("league_teams").select("id, name, division, wins, losses, ties, goals_for, goals_against, retired_at, league_id, leagues(id, name, slug, kind, primary_color, city, state)").eq("club_id", clubId),
    supabase.from("club_posts").select("*").eq("club_id", clubId).order("created_at", { ascending: false }).limit(60),
    supabase.auth.getUser(),
  ]);
  if (!club) notFound();
  const stints = ((stintRows ?? []) as unknown as Stint[]).sort((a, b) => Number(!!a.retired_at) - Number(!!b.retired_at) || (b.wins + b.losses) - (a.wins + a.losses));
  const ids = stints.map((s) => s.id);
  const posts = (postRows ?? []) as Post[];
  const trophies = posts.filter((p) => p.kind === "trophy");
  const highlights = posts.filter((p) => p.kind !== "trophy");

  const [{ data: rosterRows }, { data: gameRows }, { data: canManage }, { data: isMember }, { data: attRows }] = await Promise.all([
    supabase.from("roster_players").select("id, team_id, profile_id, name, number, position, goals, assists, shots, ground_balls, caused_turnovers, turnovers, faceoffs_won, faceoffs_taken, penalty_minutes, saves, goals_against").in("team_id", ids.length ? ids : [0]),
    supabase.from("league_games").select("id, league_id, game_date, home_team_id, away_team_id, home_score, away_score")
      .or(`home_team_id.in.(${ids.join(",") || 0}),away_team_id.in.(${ids.join(",") || 0})`).eq("status", "final").order("game_date", { ascending: false }).limit(10),
    user ? supabase.rpc("can_manage_club", { cid: clubId }) : Promise.resolve({ data: false }),
    user ? supabase.rpc("is_club_member", { cid: clubId }) : Promise.resolve({ data: false }),
    supabase.from("player_attendance").select("roster_player_id, team_games, games_played").in("team_id", ids.length ? ids : [0]),
  ]);
  const attOf = new Map((attRows ?? []).map((a) => [a.roster_player_id as number, a as { team_games: number; games_played: number }]));
  const games = (gameRows ?? []) as Game[];
  const oppIds = [...new Set(games.flatMap((g) => [g.home_team_id, g.away_team_id]).filter((x) => !ids.includes(x)))];
  const { data: opps } = oppIds.length ? await supabase.from("league_teams").select("id, name, club_id").in("id", oppIds) : { data: [] };
  const opp = new Map((opps ?? []).map((o) => [o.id as number, o as { id: number; name: string; club_id: number | null }]));

  // Teams this person could link here ("same Eagles, different league")
  let linkable: { id: number; name: string; league: string }[] = [];
  if (user && canManage) {
    const [{ data: managed }, { data: runs }] = await Promise.all([
      supabase.from("team_managers").select("team_id").eq("user_id", user.id),
      supabase.from("leagues").select("id").eq("commissioner_id", user.id),
    ]);
    const mIds = (managed ?? []).map((m) => m.team_id as number);
    const lIds = (runs ?? []).map((l) => l.id as number);
    if (mIds.length || lIds.length) {
      const filters = [mIds.length && `id.in.(${mIds.join(",")})`, lIds.length && `league_id.in.(${lIds.join(",")})`].filter(Boolean).join(",");
      const { data: cands } = await supabase.from("league_teams").select("id, name, club_id, leagues(name)").or(filters);
      linkable = ((cands ?? []) as unknown as { id: number; name: string; club_id: number | null; leagues: { name: string } | null }[])
        .filter((c) => c.club_id !== clubId)
        .map((c) => ({ id: c.id, name: c.name, league: c.leagues?.name ?? "" }))
        .sort((a, b) => Number(b.name.toLowerCase() === club.name.toLowerCase()) - Number(a.name.toLowerCase() === club.name.toLowerCase()) || a.name.localeCompare(b.name));
    }
  }

  // Record
  const sum = (list: Stint[]) => list.reduce((t, s) => ({ w: t.w + s.wins, l: t.l + s.losses, t: t.t + s.ties, rf: t.rf + s.goals_for, ra: t.ra + s.goals_against }), { w: 0, l: 0, t: 0, rf: 0, ra: 0 });
  const all = sum(stints);
  const leaguesRec = sum(stints.filter((s) => s.leagues?.kind !== "tournament"));
  const tourneyRec = sum(stints.filter((s) => s.leagues?.kind === "tournament"));
  const nTourneys = stints.filter((s) => s.leagues?.kind === "tournament").length;

  // Roster: one line per player across every league this team plays in
  const activeIds = new Set(stints.filter((s) => !s.retired_at).map((s) => s.id));
  const rosterSource = ((rosterRows ?? []) as Player[]).filter((p) => !activeIds.size || activeIds.has(p.team_id));
  const merged = new Map<string, Player & { leagues: Set<string>; gp: number; tg: number }>();
  for (const p of rosterSource) {
    const a = attOf.get(p.id);
    const key = p.profile_id ?? p.name.trim().toLowerCase();
    const lg = stints.find((s) => s.id === p.team_id)?.leagues?.name ?? "";
    const m = merged.get(key);
    if (!m) { merged.set(key, { ...p, leagues: new Set([lg]), gp: a?.games_played ?? 0, tg: a?.team_games ?? 0 }); continue; }
    m.gp += a?.games_played ?? 0; m.tg += a?.team_games ?? 0;
    for (const k of ["goals", "assists", "shots", "ground_balls", "caused_turnovers", "turnovers", "faceoffs_won", "faceoffs_taken", "penalty_minutes", "saves", "goals_against"] as const) m[k] += p[k];
    m.leagues.add(lg); m.number ||= p.number; m.position ||= p.position; m.profile_id ||= p.profile_id;
  }
  const roster = [...merged.values()].sort((a, b) => (Number(a.number) || 99) - (Number(b.number) || 99) || a.name.localeCompare(b.name));

  const color = club.color || stints[0]?.leagues?.primary_color || "#1f4fbf";
  const initials = club.name.split(/\s+/).map((w: string) => w[0]).join("").slice(0, 3).toUpperCase();
  const editing = !!canManage && sp.edit === "1";
  const box = "mt-1 w-full rounded-xl bg-night border border-white/20 px-4 py-3";

  return (
    <div className="bg-night text-white">
      {/* Header */}
      <section className="relative overflow-hidden pt-[72px]" style={{ background: `radial-gradient(90% 140% at 10% 0%, ${color}, #0b1550 60%, #060a1f)` }}>
        <div className="max-w-6xl mx-auto px-5 py-14 grid gap-10 lg:grid-cols-[auto_1fr_auto] items-center [&>*]:min-w-0">
          {club.logo_url
            // eslint-disable-next-line @next/next/no-img-element
            ? <img src={club.logo_url} alt={`${club.name} logo`} className="size-36 sm:size-44 rounded-3xl object-contain bg-white p-2 ring-4 ring-white/15 shadow-2xl" />
            : <div className="size-36 sm:size-44 rounded-3xl bg-white grid place-items-center font-display font-black text-6xl shadow-2xl" style={{ color }}>{initials}</div>}
          <div>
            <p className="text-sm font-bold uppercase tracking-[.2em] text-gold">{club.hometown || "Lacrosse"}</p>
            <h1 className="mt-2 font-display font-black italic text-6xl sm:text-8xl leading-[.88]">{club.name}</h1>
            {stints.some((st) => st.leagues) && (
              <div className="mt-4">
                <p className="text-xs font-bold uppercase tracking-[.2em] text-white/55">Plays in</p>
                <ul className="mt-2 flex flex-wrap gap-2">
                  {[...stints].filter((st) => st.leagues).sort((x, y) => Number(!!x.retired_at) - Number(!!y.retired_at)).map((st) => (
                    <li key={st.id}>
                      <Link href={`${leagueHref(st.leagues!)}?tab=teams&team=${st.id}`}
                        className={`inline-flex items-center gap-2 rounded-full border border-white/20 bg-white/10 py-1.5 pl-2 pr-3.5 text-sm font-bold hover:border-gold ${st.retired_at ? "opacity-60" : ""}`}>
                        <span aria-hidden="true" className="size-3 rounded-full ring-1 ring-white/50" style={{ background: st.leagues!.primary_color ?? "#1f4fbf" }} />
                        {st.leagues!.name}
                        <span className="font-semibold tabular-nums text-white/60">{st.wins}-{st.losses}</span>
                        {st.leagues!.kind === "tournament" && <span className="rounded-full bg-gold px-1.5 text-[10px] font-black uppercase text-white">Tournament</span>}
                        {st.retired_at && <span className="text-[10px] font-black uppercase text-white/50">Past</span>}
                      </Link>
                    </li>
                  ))}
                </ul>
              </div>
            )}
            {club.bio && <p className="mt-4 max-w-xl text-lg text-white/75 leading-relaxed">{club.bio}</p>}
            {canManage && <div className="mt-5 flex flex-wrap items-center gap-3">
              <Link href={editing ? `/teams/${clubId}` : `/teams/${clubId}?edit=1#edit`} className="rounded-full bg-white text-night px-4 py-2 text-sm font-bold hover:bg-gold hover:text-white">{editing ? "Done editing" : "Edit team page"}</Link>
              <TeamLogoButton clubId={clubId} hasLogo={!!club.logo_url} />
            </div>}
          </div>
          <div className="glass rounded-[28px] border border-white/15 px-8 py-6 text-center">
            <p className="text-xs font-bold uppercase tracking-[.2em] text-white/55">All-time record</p>
            <p className="mt-1 font-display font-black text-7xl leading-none tabular-nums">{wlt(all.w, all.l, all.t)}</p>
            <p className="mt-2 font-display font-black text-3xl gold-metal">{pct(all.w, all.l, all.t)}</p>
            <p className="mt-2 text-sm text-white/60">{stints.length - nTourneys} {stints.length - nTourneys === 1 ? "league" : "leagues"}{nTourneys ? `, ${nTourneys} ${nTourneys === 1 ? "tournament" : "tournaments"}` : ""}{trophies.length ? `, ${trophies.length} ${trophies.length === 1 ? "trophy" : "trophies"}` : ""}</p>
          </div>
        </div>
      </section>

      <div className="max-w-6xl mx-auto px-5 py-12 space-y-16">
        {sp.error && <p role="alert" className="rounded-2xl bg-cardinal/20 border border-cardinal px-5 py-3 font-semibold">{sp.error}</p>}
        {(sp.saved || sp.linked) && <p role="status" className="rounded-2xl bg-green-500/15 border border-green-500/40 px-5 py-3 font-semibold text-green-300">{sp.linked ? "Linked. That league's record now counts here." : "Team page saved."}</p>}

        {editing && (
          <form id="edit" action={saveTeamInfo} className="scroll-mt-28 glass rounded-3xl border border-white/15 p-6 grid gap-4 sm:grid-cols-2">
            <input type="hidden" name="club_id" value={clubId} />
            <h2 className="sm:col-span-2 font-display font-extrabold text-3xl">Edit team page</h2>
            <label className="block"><span className="text-sm font-semibold text-white/70">Team name</span><input name="name" required maxLength={60} defaultValue={club.name} className={box} /></label>
            <label className="block"><span className="text-sm font-semibold text-white/70">Hometown</span><input name="hometown" maxLength={60} defaultValue={club.hometown ?? ""} className={box} placeholder="Northeast Philly" /></label>
            <label className="block sm:col-span-2"><span className="text-sm font-semibold text-white/70">About the team</span><textarea name="bio" rows={3} maxLength={1000} defaultValue={club.bio ?? ""} className={box} placeholder="Started in 2019 with a bunch of guys from work. Two-time East champs." /></label>
            <label className="block"><span className="text-sm font-semibold text-white/70">Team color</span><input name="color" type="color" defaultValue={color} className="mt-1 h-14 w-full rounded-xl bg-night border border-white/20 px-2" /></label>
            <div className="flex items-end"><button className="rounded-full bg-gold text-white font-bold px-6 py-3 hover:brightness-110">Save team page</button></div>
          </form>
        )}
        {editing && linkable.length > 0 && (
          <form action={linkTeam} className="glass rounded-3xl border border-white/15 p-6 flex flex-col sm:flex-row sm:items-end gap-3">
            <input type="hidden" name="club_id" value={clubId} />
            <div className="sm:w-full sm:max-w-sm"><h3 className="font-display font-extrabold text-2xl">Playing in another league too?</h3>
              <p className="text-white/60">Link that team here so its record, roster and games all count on this page.</p></div>
            <label className="flex-1"><span className="sr-only">Team to link</span>
              <select name="team_id" required className="w-full rounded-xl bg-night border border-white/20 px-4 py-3">{linkable.map((t) => <option key={t.id} value={t.id}>{t.name} ({t.league})</option>)}</select></label>
            <button className="rounded-full bg-white/10 font-bold px-5 py-3 hover:bg-white/20">This is the same team</button>
          </form>
        )}

        {/* Trophy case */}
        {trophies.length > 0 && (
          <section aria-labelledby="trophies">
            <h2 id="trophies" className="font-display font-black italic text-5xl sm:text-6xl leading-none">Trophy case</h2>
            <div className="mt-6 flex gap-5 overflow-x-auto pb-3 snap-x [scrollbar-width:thin]">
              {trophies.map((p) => (
                <figure key={p.id} className="snap-start shrink-0 w-72 sm:w-80 rounded-[28px] p-[2px] bg-gradient-to-br from-[#fff1b8] via-[#e8243c] to-[#b97c00]">
                  <div className="rounded-[26px] bg-night overflow-hidden">
                    <Media p={p} className="aspect-[4/5] w-full object-cover" />
                    <figcaption className="px-4 py-3">
                      <p className="font-display font-extrabold text-xl text-gold">{p.caption || "Champions"}</p>
                      <p className="text-xs text-white/50">{fmt(p.created_at)}</p>
                    </figcaption>
                  </div>
                </figure>
              ))}
            </div>
          </section>
        )}

        {/* Record everywhere */}
        <section id="record" aria-labelledby="record-h" className="scroll-mt-28">
          <h2 id="record-h" className="font-display font-black italic text-5xl sm:text-6xl leading-none">Every league. Every tournament.</h2>
          <div className="mt-6 grid gap-4 sm:grid-cols-3">
            {[["Overall", all], ["Leagues", leaguesRec], ["Tournaments", tourneyRec]].map(([label, r]) => {
              const x = r as typeof all;
              return (
                <div key={label as string} className="glass rounded-3xl border border-white/10 p-6">
                  <p className="text-sm font-bold uppercase tracking-wider text-white/50">{label as string}</p>
                  {label === "Tournaments" && !nTourneys ? (<>
                    <p className="mt-1 font-display font-black text-5xl text-white/40">None yet</p>
                    <p className="text-white/50">Tournament records show up here.</p>
                  </>) : (<>
                    <p className="mt-1 font-display font-black text-5xl tabular-nums">{wlt(x.w, x.l, x.t)}</p>
                    <p className="text-white/60 tabular-nums">{pct(x.w, x.l, x.t)} <span className="text-white/35">·</span> {x.rf - x.ra > 0 ? "+" : ""}{x.rf - x.ra} goal diff</p>
                  </>)}
                </div>
              );
            })}
          </div>
          {stints.length > 0 && (
            <div className="mt-6 overflow-x-auto rounded-3xl border border-white/10">
              <table className="w-full text-left tabular-nums">
                <caption className="sr-only">Record in every league and tournament</caption>
                <thead className="bg-white/[.04] text-sm text-white/50"><tr>{["League or tournament", "Division", "W", "L", "T", "PCT", "GF", "GA", ""].map((h, i) => <th key={i} scope="col" className="px-5 py-3 font-semibold">{h}</th>)}</tr></thead>
                <tbody className="divide-y divide-white/5">
                  {stints.map((s) => (
                    <tr key={s.id}>
                      <td className="px-5 py-4">
                        {s.leagues ? <Link href={`${leagueHref(s.leagues)}?tab=teams&team=${s.id}`} className="font-semibold hover:underline">{s.leagues.name}</Link> : s.name}
                        <span className={`ml-2 rounded-full px-2 py-0.5 text-[11px] font-bold uppercase ${s.leagues?.kind === "tournament" ? "bg-gold text-white" : "bg-white/10 text-white/70"}`}>{s.leagues?.kind === "tournament" ? "Tournament" : "League"}</span>
                        {s.name.toLowerCase() !== club.name.toLowerCase() && <span className="block text-sm text-white/45">as {s.name}</span>}
                      </td>
                      <td className="px-5 py-4 text-white/70">{s.division ?? "-"}</td>
                      <td className="px-5 py-4 font-bold">{s.wins}</td><td className="px-5 py-4 font-bold">{s.losses}</td><td className="px-5 py-4 font-bold">{s.ties}</td>
                      <td className="px-5 py-4 text-gold font-bold">{pct(s.wins, s.losses, s.ties)}</td>
                      <td className="px-5 py-4 text-white/70">{s.goals_for}</td><td className="px-5 py-4 text-white/70">{s.goals_against}</td>
                      <td className="px-5 py-4 text-sm">{s.retired_at ? <span className="text-white/40">Retired</span> : <span className="text-green-400 font-semibold">Active</span>}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}
        </section>

        <div className="grid gap-12 lg:grid-cols-[1.5fr_1fr] [&>*]:min-w-0">
          {/* Roster */}
          <section aria-labelledby="roster-h">
            <h2 id="roster-h" className="font-display font-black italic text-5xl leading-none">Roster</h2>
            {roster.length ? (
              <div className="mt-6 overflow-x-auto rounded-3xl border border-white/10">
                <table className="w-full text-left tabular-nums text-sm">
                  <caption className="sr-only">Players and their stats for this team</caption>
                  <thead className="bg-white/[.04] text-white/50"><tr>{["#", "Player", "Pos", "Games", "G", "A", "GB", "PTS"].map((h) => <th key={h} scope="col" className="px-4 py-3 font-semibold">{h}</th>)}</tr></thead>
                  <tbody className="divide-y divide-white/5">
                    {roster.map((p) => (
                      <tr key={p.id}>
                        <td className="px-4 py-3 font-display font-black text-xl text-white/60">{p.number ?? ""}</td>
                        <td className="px-4 py-3 font-semibold whitespace-nowrap"><Link href={`/players/${p.profile_id ?? p.id}`} className="hover:underline">{p.name}</Link>
                          {p.leagues.size > 1 && <span className="block text-xs font-normal text-white/45">{p.leagues.size} leagues</span>}</td>
                        <td className="px-4 py-3 text-white/60">{p.position ?? ""}</td>
                        <td className="px-4 py-3 whitespace-nowrap">{p.tg ? <span title={`Made ${p.gp} of ${p.tg} games`}>{p.gp}/{p.tg}</span> : <span className="text-white/35">-</span>}</td>
                        <td className="px-4 py-3">{p.goals}</td><td className="px-4 py-3">{p.assists}</td><td className="px-4 py-3">{p.ground_balls}</td>
                        <td className="px-4 py-3 font-bold text-gold">{points(p)}</td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            ) : <p className="mt-4 text-white/60">No players on the roster yet.</p>}
          </section>

          {/* Recent games */}
          <section aria-labelledby="games-h">
            <h2 id="games-h" className="font-display font-black italic text-5xl leading-none">Recent games</h2>
            {games.length ? (
              <ul className="mt-6 space-y-2">
                {games.map((g) => {
                  const home = ids.includes(g.home_team_id);
                  const us = home ? g.home_score : g.away_score; const them = home ? g.away_score : g.home_score;
                  const o = opp.get(home ? g.away_team_id : g.home_team_id);
                  const lg = stints.find((s) => s.league_id === g.league_id)?.leagues;
                  const res = (us ?? 0) > (them ?? 0) ? "W" : (us ?? 0) < (them ?? 0) ? "L" : "T";
                  return (
                    <li key={g.id} className="flex items-center gap-4 rounded-2xl bg-white/[.04] border border-white/10 px-4 py-3">
                      <span className={`grid size-9 shrink-0 place-items-center rounded-full font-black ${res === "W" ? "bg-green-500 text-night" : res === "L" ? "bg-cardinal text-white" : "bg-white/20"}`}>{res}</span>
                      <div className="min-w-0 flex-1">
                        <p className="font-semibold truncate">{home ? "vs" : "at"} {o?.club_id ? <Link href={`/teams/${o.club_id}`} className="hover:underline">{o.name}</Link> : o?.name ?? "TBA"}</p>
                        <p className="text-xs text-white/50 truncate">{fmt(g.game_date)}{lg ? `, ${lg.name}` : ""}</p>
                      </div>
                      <span className="font-display font-black text-2xl tabular-nums">{us}-{them}</span>
                    </li>
                  );
                })}
              </ul>
            ) : <p className="mt-4 text-white/60">No finished games yet.</p>}
          </section>
        </div>

        {/* Highlights */}
        <section id="highlights" aria-labelledby="hl-h" className="scroll-mt-28">
          <h2 id="hl-h" className="font-display font-black italic text-5xl sm:text-6xl leading-none">Highlights</h2>
          <p className="mt-2 text-white/60">{isMember ? "Anyone on this roster can post." : "Photos and clips from the team."}</p>
          {isMember && <div className="mt-6"><TeamPostComposer clubId={clubId} /></div>}
          {highlights.length ? (
            <div className="mt-6 columns-1 sm:columns-2 lg:columns-3 gap-4 [&>*]:mb-4">
              {highlights.map((p) => (
                <figure key={p.id} className="break-inside-avoid overflow-hidden rounded-3xl bg-white/[.04] border border-white/10">
                  <Media p={p} className="w-full" />
                  {(p.caption || user) && (
                    <figcaption className="flex items-start justify-between gap-3 px-4 py-3">
                      <div>{p.caption && <p className="text-white/85">{p.caption}</p>}<p className="text-xs text-white/45">{fmt(p.created_at)}</p></div>
                      {user && (user.id === p.user_id || canManage) && (
                        <form action={deleteTeamPost}><input type="hidden" name="club_id" value={clubId} /><input type="hidden" name="post_id" value={p.id} />
                          <button className="text-xs text-white/50 underline hover:text-cardinal">Delete</button></form>
                      )}
                    </figcaption>
                  )}
                </figure>
              ))}
            </div>
          ) : !isMember && <p className="mt-4 text-white/60">No highlights posted yet.</p>}
          {canManage && trophies.length > 0 && (
            <details className="mt-6 text-sm text-white/60"><summary className="cursor-pointer">Remove a trophy picture</summary>
              <ul className="mt-2 space-y-1">{trophies.map((p) => (
                <li key={p.id}><form action={deleteTeamPost} className="inline"><input type="hidden" name="club_id" value={clubId} /><input type="hidden" name="post_id" value={p.id} />
                  {p.caption || "Trophy"} ({fmt(p.created_at)}) <button className="underline hover:text-cardinal">Delete</button></form></li>))}</ul>
            </details>
          )}
        </section>
      </div>
    </div>
  );
}

export default function TeamPage({ params, searchParams }: { params: P; searchParams: SP }) {
  return <Suspense fallback={<div className="h-[60vh] bg-night" />}><Team params={params} searchParams={searchParams} /></Suspense>;
}
