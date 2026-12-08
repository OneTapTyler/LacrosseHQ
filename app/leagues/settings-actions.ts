"use server";
import { redirect } from "next/navigation";
import { revalidatePath } from "next/cache";
import { supabaseServer } from "@/lib/supabase";
import { lookupZip } from "@/lib/geo";
import { themeKey } from "@/lib/themes";
import { sanctionValue } from "@/lib/sanctions";
import { readPlayDays, playDaysLabel } from "@/lib/playdays";

// Everything here runs as the signed-in person, so the database only lets
// the league's commissioner or a Lacrosse HQ admin change anything.

const text = (fd: FormData, k: string, max = 500) => String(fd.get(k) ?? "").trim().slice(0, max) || null;
const hex = (v: unknown, fallback: string) => (/^#[0-9a-f]{6}$/i.test(String(v)) ? String(v) : fallback);

function refresh(leaguePath: string) {
  revalidatePath(leaguePath, "layout");
  revalidatePath("/");
}

function back(fd: FormData, section: string, error?: string) {
  const path = String(fd.get("path") || "/");
  refresh(String(fd.get("league_path") || "/"));
  const q = error ? `error=${encodeURIComponent(error)}` : `saved=${section}`;
  redirect(`${path}?${q}#${section}`);
}

async function update(fd: FormData, values: Record<string, unknown>) {
  const supabase = await supabaseServer();
  const { data, error } = await supabase.from("leagues").update(values).eq("id", Number(fd.get("league_id"))).select("id");
  if (error) return error.code === "23505" ? "That name or web address is already taken." : "That couldn't be saved. Try again.";
  if (!data?.length) return "Only the commissioner can change these settings.";
  return undefined;
}

export async function saveBasics(fd: FormData) {
  const name = text(fd, "name", 80);
  if (!name) return back(fd, "basics", "Your league needs a name.");
  back(fd, "basics", await update(fd, {
    name, tagline: text(fd, "tagline", 120), format: fd.get("format") === "field" ? "field" : "box", sanctioned_by: sanctionValue(fd.get("sanctioned_by")), description: text(fd, "description", 2000), news: text(fd, "news", 1000),
  }));
}

export async function saveLocation(fd: FormData) {
  const place = lookupZip(String(fd.get("zip") || ""));
  if (!place) return back(fd, "location", "That zip code wasn't found. Check the five digits.");
  back(fd, "location", await update(fd, {
    zip: place.zip, latitude: place.latitude, longitude: place.longitude,
    city: text(fd, "city", 60) ?? place.city, state: place.state,
  }));
}

export async function saveGameInfo(fd: FormData) {
  const fb = text(fd, "facebook_url", 300);
  if (fb && !/^https:\/\/(www\.|m\.)?facebook\.com\//i.test(fb)) return back(fd, "games", "The Facebook link should start with https://facebook.com/");
  const days = readPlayDays(fd.get("play_days"));
  back(fd, "games", await update(fd, {
    // The first game day stays in play_day for anything that only knows one day
    play_days: days, play_day: days[0]?.day ?? null,
    game_nights: text(fd, "game_nights", 80) ?? (playDaysLabel(days) || null),
    contact_email: text(fd, "contact_email", 200), facebook_url: fb,
  }));
}

export async function saveLookAndColors(fd: FormData) {
  back(fd, "look", await update(fd, {
    primary_color: hex(fd.get("primary_color"), "#1f4fbf"), accent_color: hex(fd.get("accent_color"), "#e8243c"),
    theme: themeKey(fd.get("theme")),
  }));
}

export async function saveLeagueRules(fd: FormData) {
  back(fd, "rules", await update(fd, { rules: text(fd, "rules", 20000) }));
}

export async function addTeam(fd: FormData) {
  const name = text(fd, "team_name", 60);
  if (!name) return back(fd, "teams", "Type the team's name first.");
  const supabase = await supabaseServer();
  const { error } = await supabase.from("league_teams").insert({ league_id: Number(fd.get("league_id")), name, division: text(fd, "division", 60) });
  back(fd, "teams", error ? "Only the commissioner can add teams." : undefined);
}

export async function renameTeams(fd: FormData) {
  const supabase = await supabaseServer();
  const leagueId = Number(fd.get("league_id"));
  for (const [k, v] of fd.entries()) {
    const m = /^team_(\d+)$/.exec(k);
    const name = String(v).trim().slice(0, 60);
    if (m && name) {
      const { error } = await supabase.from("league_teams").update({ name }).eq("id", Number(m[1])).eq("league_id", leagueId);
      if (error) return back(fd, "teams", "A team name couldn't be saved.");
    }
  }
  back(fd, "teams");
}

// Called straight from the settings page (not a form post)

export async function setLeagueLogo(leagueId: number, url: string | null, leaguePath: string) {
  if (url && !url.startsWith(`${process.env.NEXT_PUBLIC_SUPABASE_URL}/storage/v1/object/public/league-logos/${leagueId}/`)) return { error: "That logo couldn't be saved." };
  const supabase = await supabaseServer();
  const { data, error } = await supabase.from("leagues").update({ logo_url: url }).eq("id", leagueId).select("id");
  if (error || !data?.length) return { error: "Only the commissioner can change the logo." };
  refresh(leaguePath);
  return {};
}

export async function saveDivisions(leagueId: number, divisions: { name: string; teamIds: number[] }[], leaguePath: string) {
  const clean = divisions.map((d) => ({ name: d.name.trim().slice(0, 40), teamIds: d.teamIds })).filter((d) => d.name);
  const names = clean.map((d) => d.name.toLowerCase());
  if (new Set(names).size !== names.length) return { error: "Two divisions have the same name." };
  const supabase = await supabaseServer();
  const { data, error } = await supabase.from("leagues").update({ divisions: clean.map((d) => d.name) }).eq("id", leagueId).select("id");
  if (error || !data?.length) return { error: "Only the commissioner can change divisions." };
  const { data: teams } = await supabase.from("league_teams").select("id").eq("league_id", leagueId);
  for (const t of teams ?? []) {
    const division = clean.find((d) => d.teamIds.includes(t.id))?.name ?? null;
    await supabase.from("league_teams").update({ division }).eq("id", t.id);
  }
  refresh(leaguePath);
  return {};
}

type Park = { name: string; address: string; fields: string[] };
export async function saveFields(leagueId: number, parks: Park[], leaguePath: string) {
  const clean = parks
    .map((p) => ({ name: p.name.trim().slice(0, 80), address: p.address.trim().slice(0, 200), fields: p.fields.map((f) => f.trim().slice(0, 40)).filter(Boolean) }))
    .filter((p) => p.name);
  const supabase = await supabaseServer();
  const { data, error } = await supabase.from("leagues").update({ fields: clean }).eq("id", leagueId).select("id");
  if (error || !data?.length) return { error: "Only the commissioner can change fields." };
  refresh(leaguePath);
  return {};
}

/** Retired teams keep every game and stat but drop out of standings and pickers. */
export async function retireTeam(fd: FormData) {
  const supabase = await supabaseServer();
  const { data } = await supabase.from("league_teams").update({ retired_at: new Date().toISOString() })
    .eq("id", Number(fd.get("team_id"))).eq("league_id", Number(fd.get("league_id"))).select("id");
  back(fd, "teams", data?.length ? undefined : "Only the commissioner can retire teams.");
}

export async function restoreTeam(fd: FormData) {
  const supabase = await supabaseServer();
  const { data } = await supabase.from("league_teams").update({ retired_at: null })
    .eq("id", Number(fd.get("team_id"))).eq("league_id", Number(fd.get("league_id"))).select("id");
  back(fd, "teams", data?.length ? undefined : "Only the commissioner can bring a team back.");
}
