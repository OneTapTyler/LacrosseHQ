"use server";
import { revalidatePath } from "next/cache";
import { supabaseServer } from "@/lib/supabase";

export type NewGame = { away: number; home: number; field?: string; time?: string };

/** Commissioner (or site admin) adds a day's games in one go. Database rules block everyone else. */
export async function addScheduleDay(leagueId: number, date: string, games: NewGame[], paths: string[]) {
  if (!/^\d{4}-\d{2}-\d{2}$/.test(date)) return { error: "Pick a date first." };
  const rows = games
    .filter((g) => g.away && g.home && g.away !== g.home)
    .map((g) => ({ league_id: leagueId, game_date: date, away_team_id: g.away, home_team_id: g.home, field: g.field || null, game_time: g.time || null }));
  if (!rows.length) return { error: "Pick two teams for at least one game." };
  const supabase = await supabaseServer();
  const { error } = await supabase.from("league_games").insert(rows);
  if (error) return { error: "Only the commissioner or a Lacrosse HQ admin can add games to this schedule." };
  for (const p of paths) revalidatePath(p);
  return { ok: true, count: rows.length };
}

export async function deleteScheduledGame(gameId: number, paths: string[]) {
  const supabase = await supabaseServer();
  const { error } = await supabase.from("league_games").delete().eq("id", gameId).eq("status", "scheduled");
  if (error) return { error: "Couldn't remove that game." };
  for (const p of paths) revalidatePath(p);
  return { ok: true };
}
