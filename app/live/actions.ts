"use server";
import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";
import { supabaseServer } from "@/lib/supabase";

type Row = { id: number; status: string; home_score: number | null; away_score: number | null; period: number };

/**
 * Quick scoreboard for the commissioner or a team's sheet keeper. Database rules decide who may change a game,
 * so anyone else's request changes nothing. The game sheet is the better way to keep score: it keeps stats too.
 */
export async function scoreGame(formData: FormData) {
  const id = Number(formData.get("game_id"));
  const op = String(formData.get("op"));
  const back = String(formData.get("path") || "/");
  const supabase = await supabaseServer();
  const { data: { user } } = await supabase.auth.getUser();
  if (!user) redirect(`/login?next=${encodeURIComponent(back)}`);

  const { data: g } = await supabase.from("league_games").select("id, status, home_score, away_score, period").eq("id", id).maybeSingle<Row>();
  if (!g) return;

  const home = g.home_score ?? 0, away = g.away_score ?? 0;
  let patch: Record<string, unknown> = {};
  switch (op) {
    case "start": patch = { status: "live", home_score: home, away_score: away, period: 1 }; break;
    case "resume": patch = { status: "live" }; break;
    case "home+": patch = { home_score: home + 1 }; break;
    case "home-": patch = { home_score: Math.max(0, home - 1) }; break;
    case "away+": patch = { away_score: away + 1 }; break;
    case "away-": patch = { away_score: Math.max(0, away - 1) }; break;
    case "next": patch = { period: Math.min(12, g.period + 1) }; break;
    case "prev": patch = { period: Math.max(1, g.period - 1) }; break;
    case "final": {
      await supabase.rpc("end_game", { gid: id });
      for (const p of [back, "/", "/live"]) revalidatePath(p);
      return;
    }
    default: return;
  }
  await supabase.from("league_games").update({ ...patch, live_updated_at: new Date().toISOString() }).eq("id", id);
  revalidatePath(back);
  revalidatePath("/");
  revalidatePath("/live");
}
