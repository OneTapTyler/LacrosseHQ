import { supabaseServer } from "@/lib/supabase";

export type LiveGame = {
  id: number; league_id: number; field: string | null;
  home_score: number | null; away_score: number | null;
  period: number;
  league: { name: string; slug: string | null; primary_color: string | null; accent_color: string | null; format: string | null } | null;
  home: { name: string } | null; away: { name: string } | null;
};

const SELECT = "id, league_id, field, home_score, away_score, period, league:leagues(name, slug, primary_color, accent_color, format), home:league_teams!league_games_home_team_id_fkey(name), away:league_teams!league_games_away_team_id_fkey(name)";

/** Every live game on Lacrosse HQ, or only those in the given leagues. */
export async function liveGames(leagueIds?: number[]): Promise<LiveGame[]> {
  if (leagueIds && !leagueIds.length) return [];
  const supabase = await supabaseServer();
  let q = supabase.from("league_games").select(SELECT).eq("status", "live").order("live_updated_at", { ascending: false, nullsFirst: false });
  if (leagueIds) q = q.in("league_id", leagueIds);
  const { data } = await q;
  return (data ?? []) as unknown as LiveGame[];
}

/** The signed-in user (if any) and the ids of the leagues they belong to. */
export async function myLeagueIds() {
  const supabase = await supabaseServer();
  const { data: { user } } = await supabase.auth.getUser();
  if (!user) return { user: null, ids: null as number[] | null };
  const { data } = await supabase.from("league_members").select("league_id").eq("user_id", user.id);
  return { user, ids: (data ?? []).map((m) => m.league_id as number) };
}
