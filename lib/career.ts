import type { SupabaseClient } from "@supabase/supabase-js";
import { add, blank, lineFor, officialOnly, EVENT_COLS, type Event, type Totals } from "@/lib/lax";

/** A player's line: lacrosse totals plus games played. */
export type Line = Totals & { g: number };
export const blankLine = (): Line => ({ ...blank(), g: 0 });
export const addLine = (a: Line, b: Line): Line => ({ ...add(a, b), g: a.g + b.g });

export type League = { id: number; name: string; slug: string | null; primary_color: string | null; accent_color: string | null; logo_url: string | null; play_day: string | null; format?: string | null };
export type Spot = {
  id: number; name: string; number: string | null; position: string | null; season: string; team_id: number | null; profile_id: string | null; person_id: string | null; league_id: number;
  league_teams: { id: number; name: string; club_id: number | null; leagues: League | null } | null;
};
type GameRow = { id: number; league_id: number; game_date: string; game_time: string | null; note: string | null; status: string; home_team_id: number; away_team_id: number; home_score: number | null; away_score: number | null };

export type LogRow = {
  game: GameRow; spot: Spot; league: League | null; home: boolean; opp: string; events: Event[]; line: Line;
  us: number | null; them: number | null; res: "W" | "L" | "T" | null;
};

const SPOT = "id, name, number, position, season, team_id, profile_id, person_id, league_id, league_teams!roster_players_team_id_fkey(id, name, club_id, leagues(id, name, slug, primary_color, accent_color, logo_url, play_day, format))";

/** Every roster spot that belongs to the same guy, in every league he plays in. */
export async function findSpots(supabase: SupabaseClient, by: { spotId?: number; profileId?: string }): Promise<Spot[]> {
  let seed: Spot[] = [];
  if (by.spotId) {
    const { data } = await supabase.from("roster_players").select(SPOT).eq("id", by.spotId);
    seed = (data ?? []) as unknown as Spot[];
  } else if (by.profileId) {
    const { data } = await supabase.from("roster_players").select(SPOT).eq("profile_id", by.profileId);
    seed = (data ?? []) as unknown as Spot[];
  }
  const people = [...new Set(seed.map((s) => s.person_id).filter(Boolean))] as string[];
  const profiles = [...new Set(seed.map((s) => s.profile_id).filter(Boolean))] as string[];
  const more: Spot[] = [];
  if (people.length) {
    const { data } = await supabase.from("roster_players").select(SPOT).in("person_id", people);
    more.push(...((data ?? []) as unknown as Spot[]));
  }
  if (profiles.length) {
    const { data } = await supabase.from("roster_players").select(SPOT).in("profile_id", profiles);
    more.push(...((data ?? []) as unknown as Spot[]));
  }
  const all = new Map<number, Spot>();
  for (const s of [...seed, ...more]) all.set(s.id, s);
  return [...all.values()];
}

/** Game-by-game log across all of his spots, newest first. */
export async function careerLog(supabase: SupabaseClient, spots: Spot[]): Promise<LogRow[]> {
  if (!spots.length) return [];
  const ids = spots.map((s) => s.id);
  const list = ids.join(",");
  const [{ data: evRows }, { data: dressed }] = await Promise.all([
    supabase.from("game_events").select(EVENT_COLS).or(`player_id.in.(${list}),assist_id.in.(${list}),other_id.in.(${list})`).limit(10000),
    supabase.from("game_rosters").select("game_id, player_id").in("player_id", ids),
  ]);
  const gameIdsSeen = new Set<number>([...(evRows ?? []).map((e) => e.game_id as number), ...(dressed ?? []).map((d) => d.game_id as number)]);
  if (!gameIdsSeen.size) return [];
  // Need every event in those games to know which sheet is official
  const { data: allEv } = await supabase.from("game_events").select(EVENT_COLS).in("game_id", [...gameIdsSeen]).limit(20000);
  const official = officialOnly((allEv ?? []) as Event[]);
  const { data: gameRows } = await supabase.from("league_games")
    .select("id, league_id, game_date, game_time, note, status, home_team_id, away_team_id, home_score, away_score").in("id", [...gameIdsSeen]);
  const games = (gameRows ?? []) as GameRow[];

  const spotIn = (g: GameRow) => spots.find((s) => s.team_id === g.home_team_id || s.team_id === g.away_team_id)
    ?? spots.find((s) => (dressed ?? []).some((d) => d.game_id === g.id && d.player_id === s.id))
    ?? spots.find((s) => official.some((e) => e.game_id === g.id && [e.player_id, e.assist_id, e.other_id].includes(s.id)));
  const oppIds = [...new Set(games.map((g) => { const s = spotIn(g); return g.home_team_id === s?.team_id ? g.away_team_id : g.home_team_id; }))];
  const { data: opps } = oppIds.length ? await supabase.from("league_teams").select("id, name").in("id", oppIds) : { data: [] };
  const oppName = new Map((opps ?? []).map((t) => [t.id as number, t.name as string]));

  return games.flatMap((g) => {
    const spot = spotIn(g);
    if (!spot) return [];
    const home = g.home_team_id === spot.team_id;
    const events = official.filter((e) => e.game_id === g.id && [e.player_id, e.assist_id, e.other_id].includes(spot.id));
    const line: Line = { ...lineFor(events, spot.id), g: 1 };
    const us = home ? g.home_score : g.away_score; const them = home ? g.away_score : g.home_score;
    const res = g.status !== "final" ? null : (us ?? 0) > (them ?? 0) ? "W" : (us ?? 0) < (them ?? 0) ? "L" : "T";
    return [{ game: g, spot, league: spot.league_teams?.leagues ?? null, home, opp: oppName.get(home ? g.away_team_id : g.home_team_id) ?? "TBA", events, line, us, them, res } as LogRow];
  }).sort((a, b) => b.game.game_date.localeCompare(a.game.game_date) || b.game.id - a.game.id);
}

export const sumLines = (rows: LogRow[]) => rows.reduce((t, x) => addLine(t, x.line), blankLine());
