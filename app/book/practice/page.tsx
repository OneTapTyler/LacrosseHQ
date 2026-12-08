import { Suspense } from "react";
import type { Metadata } from "next";
import { redirect } from "next/navigation";
import { supabaseServer } from "@/lib/supabase";
import PracticeBook from "@/app/components/PracticeBook";

export const metadata: Metadata = { title: "Practice the game sheet | Lacrosse HQ" };

const PRETEND = ["Mike Russo", "Dave Kowalski", "Chris Malone", "Joe DiNardo", "Steve Park", "Tom Brennan", "Rob Castillo", "Nick Fazio", "Pat Doyle", "Jimmy Lutz"];
const SLUGGERS = ["Big Al Moretti", "Frankie Cruz", "Danny Shaw", "Bobby Kline", "Eddie Vance", "Lou Romano", "Matt Healy", "Sal Greco", "Kevin Burke", "Ray Dunn"];
const SPOTS = ["Goalie", "Defense", "Defense", "Transition", "Forward", "Forward", "Defense", "Transition", "Forward", "Forward"];
type Pl = { id: number; name: string; number: string | null; position: string | null };
const pretend = (list: string[], start: number): Pl[] => list.map((name, i) => ({ id: start + i, name, number: String(((i * 7) % 40) + 2), position: SPOTS[i] ?? null }));

/** Uses the manager's own team and roster when he has one, so practice looks like his real game day. */
async function Practice() {
  const supabase = await supabaseServer();
  const { data: { user } } = await supabase.auth.getUser();
  if (!user) redirect("/login?next=/book/practice");
  const { data: managing } = await supabase.from("team_managers").select("team_id").eq("user_id", user.id).limit(1);
  const teamId = managing?.[0]?.team_id as number | undefined;
  let home: { name: string; players: Pl[] } = { name: "Your team", players: pretend(PRETEND, 900001) };
  if (teamId) {
    const [{ data: team }, { data: roster }] = await Promise.all([
      supabase.from("league_teams").select("name").eq("id", teamId).maybeSingle(),
      supabase.from("roster_players").select("id, name, number, position").eq("team_id", teamId).order("name"),
    ]);
    if (team?.name) home = { name: team.name, players: (roster ?? []).length >= 3 ? (roster ?? []).map((p) => ({ id: p.id as number, name: p.name as string, number: (p.number as string | null) ?? null, position: (p.position as string | null) ?? null })) : home.players };
  }
  const away = { name: "Practice Squad", players: pretend(SLUGGERS, 800001) };
  return <PracticeBook home={home} away={away} />;
}

export default function PracticePage() {
  return (
    <div className="bg-night text-white min-h-screen">
      <div className="max-w-3xl mx-auto px-5 pt-32 pb-24">
        <h1 className="font-display font-black italic text-5xl sm:text-6xl leading-none">Practice the game sheet</h1>
        <Suspense fallback={<div className="mt-8 h-64 rounded-3xl bg-white/5" />}><Practice /></Suspense>
      </div>
    </div>
  );
}
