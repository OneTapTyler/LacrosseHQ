"use server";
import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";
import { supabaseServer } from "@/lib/supabase";
import { officialOnly, scoreOf, type Kind } from "@/lib/lax";

type Supa = Awaited<ReturnType<typeof supabaseServer>>;
const KINDS: Kind[] = ["goal", "shot", "save", "ground_ball", "caused_turnover", "turnover", "faceoff", "penalty"];

/** The official sheet (home, or away when home keeps none) runs the live scoreboard. */
async function syncScoreboard(supabase: Supa, gameId: number) {
  const { data } = await supabase.from("game_events").select("game_id, book_side, kind, team_side").eq("game_id", gameId);
  const s = scoreOf(officialOnly(data ?? []) as { kind: Kind; team_side: "home" | "away" }[]);
  await supabase.from("league_games").update({ status: "live", home_score: s.home, away_score: s.away, live_updated_at: new Date().toISOString() })
    .eq("id", gameId).neq("status", "final");
}

export type EventInput = {
  gameId: number; side: "home" | "away"; period: number; teamSide: "home" | "away"; kind: Kind;
  playerId: number | null; assistId?: number | null; otherId?: number | null; minutes?: number | null; note?: string | null; path: string;
};

/** Saves one tap from the game sheet. Database rules decide who may write. */
export async function recordEvent(input: EventInput) {
  const supabase = await supabaseServer();
  const { data: { user } } = await supabase.auth.getUser();
  if (!user) return { error: "Sign in to keep the game sheet." };
  if (!KINDS.includes(input.kind)) return { error: "Pick what happened." };
  if (!input.playerId && input.kind !== "save") return { error: "Pick the player." };
  const { error } = await supabase.from("game_events").insert({
    game_id: input.gameId, book_side: input.side, period: Math.max(1, Math.min(12, input.period)),
    team_side: input.teamSide, kind: input.kind,
    player_id: input.playerId,
    assist_id: input.kind === "goal" && input.assistId && input.assistId !== input.playerId ? input.assistId : null,
    other_id: ["goal", "save", "faceoff"].includes(input.kind) ? input.otherId ?? null : null,
    minutes: input.kind === "penalty" ? Math.max(0, Math.min(10, Number(input.minutes) || 0)) : null,
    note: input.kind === "penalty" && input.note ? String(input.note).slice(0, 80) : null,
  });
  if (error) return { error: "That couldn't be saved. You may not have access to this sheet, or the game is over." };
  await syncScoreboard(supabase, input.gameId);
  for (const p of [input.path, "/", "/live"]) revalidatePath(p);
  return { ok: true };
}

export async function deleteEvent(formData: FormData) {
  const supabase = await supabaseServer();
  const back = String(formData.get("path") || "/");
  const gameId = Number(formData.get("game_id"));
  await supabase.from("game_events").delete().eq("id", Number(formData.get("event_id")));
  await syncScoreboard(supabase, gameId);
  for (const p of [back.split("?")[0], "/", "/live"]) revalidatePath(p);
  redirect(back);
}

/** Moves the game to another period. Anyone keeping either team's sheet can do it. */
export async function setPeriod(formData: FormData) {
  const supabase = await supabaseServer();
  const back = String(formData.get("path") || "/");
  const period = Math.max(1, Math.min(12, Number(formData.get("period")) || 1));
  await supabase.from("league_games").update({ period, status: "live", live_updated_at: new Date().toISOString() })
    .eq("id", Number(formData.get("game_id"))).neq("status", "final");
  for (const p of [back.split("?")[0], "/", "/live"]) revalidatePath(p);
  redirect(back);
}

/** Who dressed for this game. Drives games played and attendance. */
export async function setDressed(formData: FormData) {
  const supabase = await supabaseServer();
  const back = String(formData.get("path") || "/");
  const gameId = Number(formData.get("game_id"));
  const teamId = Number(formData.get("team_id"));
  const picked = formData.getAll("player").map(Number).filter(Boolean);
  await supabase.from("game_rosters").delete().eq("game_id", gameId).eq("team_id", teamId);
  if (picked.length) await supabase.from("game_rosters").insert(picked.map((player_id) => ({ game_id: gameId, team_id: teamId, player_id })));
  revalidatePath(back.split("?")[0]);
  redirect(`${back}${back.includes("?") ? "&" : "?"}notice=${encodeURIComponent("Saved who dressed.")}`);
}

export async function endGameFromBook(formData: FormData) {
  const supabase = await supabaseServer();
  const back = String(formData.get("path") || "/");
  const { data, error } = await supabase.rpc("end_game", { gid: Number(formData.get("game_id")) });
  const r = (data ?? [])[0] as { official: string | null; applied: number } | undefined;
  const msg = error ? "The game couldn't be ended." : r?.official ? `Final. ${r.applied} plays from the ${r.official} sheet went on the stat sheet, and the standings are updated.` : "Final. No sheet was kept, so only the score counts.";
  for (const p of [back.split("?")[0], "/", "/live"]) revalidatePath(p);
  redirect(`${back}${back.includes("?") ? "&" : "?"}notice=${encodeURIComponent(msg)}`);
}

/** Adds a throwaway "Test Player N" to a team. It is deleted automatically one day later. */
export async function addTestPlayer(teamId: number, path: string) {
  const supabase = await supabaseServer();
  const { data, error } = await supabase.rpc("add_test_player", { tid: teamId });
  if (error) return { error: "Only people keeping this team's sheet can add test players." };
  revalidatePath(path);
  return { id: data as number };
}
