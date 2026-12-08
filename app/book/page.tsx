import { Suspense } from "react";
import type { Metadata } from "next";
import Link from "next/link";
import { redirect } from "next/navigation";
import { supabaseServer } from "@/lib/supabase";
import InstallTip from "@/app/components/InstallTip";

export const metadata: Metadata = { title: "Keep the game sheet | Lacrosse HQ" };

type G = {
  id: number; league_id: number; game_date: string; game_time: string | null; field: string | null; status: string;
  home_team_id: number; away_team_id: number; home_score: number | null; away_score: number | null;
  league: { name: string; slug: string | null; logo_url: string | null } | null;
};
const fmt = (d: string) => new Date(d + "T12:00:00").toLocaleDateString("en-US", { weekday: "short", month: "short", day: "numeric" });

/** The game sheet's home screen: every game you can keep the sheet for, today's on top. */
async function Games() {
  const supabase = await supabaseServer();
  const { data: { user } } = await supabase.auth.getUser();
  if (!user) redirect("/login?next=/book");
  const passDay = new Date().toLocaleDateString("en-CA", { timeZone: "America/New_York" });
  const [{ data: managing }, { data: running }, { data: passes }] = await Promise.all([
    supabase.from("team_managers").select("team_id").eq("user_id", user.id),
    supabase.from("leagues").select("id").eq("commissioner_id", user.id),
    // A day pass from a manager counts too, for today only
    supabase.from("book_passes").select("team_id").eq("user_id", user.id).eq("pass_date", passDay),
  ]);
  const teamIds = [...new Set([...(managing ?? []), ...(passes ?? [])].map((r) => r.team_id as number))];
  const leagueIds = (running ?? []).map((r) => r.id as number);
  const ors = [
    ...(teamIds.length ? [`home_team_id.in.(${teamIds.join(",")})`, `away_team_id.in.(${teamIds.join(",")})`] : []),
    ...(leagueIds.length ? [`league_id.in.(${leagueIds.join(",")})`] : []),
  ];
  if (!ors.length) {
    return (
      <div className="mt-8 rounded-3xl border border-dashed border-white/20 p-8 text-center">
        <p className="font-display font-extrabold text-2xl">No game sheets to keep yet</p>
        <p className="mt-2 text-white/60">Managers and commissioners keep the game sheet. If your manager gives you a day pass, that day&apos;s games show up here.</p>
        <Link href="/schedule" className="mt-5 inline-block rounded-full bg-white text-night font-bold px-6 py-3 hover:bg-gold hover:text-white">My schedule</Link>
      </div>
    );
  }
  const today = new Date().toLocaleDateString("en-CA", { timeZone: "America/New_York" });
  const { data } = await supabase.from("league_games")
    .select("id, league_id, game_date, game_time, field, status, home_team_id, away_team_id, home_score, away_score, league:leagues(name, slug, logo_url)")
    .or(ors.join(",")).neq("status", "final").gte("game_date", today)
    .order("game_date").order("game_time", { nullsFirst: false }).limit(40);
  const games = (data ?? []) as unknown as G[];
  const live = (await supabase.from("league_games").select("id, league_id, game_date, game_time, field, status, home_team_id, away_team_id, home_score, away_score, league:leagues(name, slug, logo_url)")
    .or(ors.join(",")).eq("status", "live")).data as unknown as G[] | null;
  const all = [...(live ?? []).filter((l) => !games.some((g) => g.id === l.id)), ...games];
  const ids = [...new Set(all.flatMap((g) => [g.home_team_id, g.away_team_id]))];
  const { data: teams } = await supabase.from("league_teams").select("id, name").in("id", ids.length ? ids : [0]);
  const tn = (id: number) => (teams ?? []).find((t) => t.id === id)?.name ?? "TBA";
  const mine = new Set(teamIds);
  const todays = all.filter((g) => g.status === "live" || g.game_date === today);
  const later = all.filter((g) => !todays.includes(g));

  const Card = ({ g }: { g: G }) => {
    const side = mine.has(g.home_team_id) || !mine.has(g.away_team_id) ? "home" : "away";
    return (
      <li>
        <Link href={`/${g.league?.slug ?? g.league_id}/book/${g.id}?side=${side}`}
          className="flex items-center gap-4 rounded-2xl bg-white/5 border border-white/10 px-4 py-4 hover:border-gold active:scale-[.99] transition">
          {g.league?.logo_url
            // eslint-disable-next-line @next/next/no-img-element
            ? <img src={g.league.logo_url} alt="" className="size-11 shrink-0 rounded-full bg-white/10 object-contain" />
            : <span className="size-11 shrink-0 rounded-full bg-royal" />}
          <div className="min-w-0 flex-1">
            <p className="truncate font-display font-extrabold text-lg">{tn(g.away_team_id)} <span className="font-normal text-white/45">at</span> {tn(g.home_team_id)}</p>
            <p className="truncate text-sm text-white/55">{g.status === "live" ? <span className="font-bold text-cardinal">LIVE · </span> : null}{fmt(g.game_date)}{g.game_time ? ` · ${g.game_time}` : ""}{g.field ? ` · ${g.field}` : ""}</p>
          </div>
          <span className="shrink-0 rounded-full bg-gold px-4 py-2 text-sm font-black text-white">{g.status === "live" ? "Resume" : "Score"}</span>
        </Link>
      </li>
    );
  };
  return (
    <>
      <h2 className="mt-8 font-display font-extrabold text-2xl">Today</h2>
      {todays.length ? <ul className="mt-3 space-y-3">{todays.map((g) => <Card key={g.id} g={g} />)}</ul>
        : <p className="mt-2 text-white/55">No games today.</p>}
      {later.length > 0 && <>
        <h2 className="mt-10 font-display font-extrabold text-2xl">Coming up</h2>
        <ul className="mt-3 space-y-3">{later.slice(0, 12).map((g) => <Card key={g.id} g={g} />)}</ul>
      </>}
    </>
  );
}

export default function BookHome() {
  return (
    <div className="bg-night text-white min-h-screen">
      <div className="max-w-xl mx-auto px-5 pt-32 pb-24">
        <h1 className="font-display font-black italic text-5xl leading-none">Keep the game sheet</h1>
        <p className="mt-3 text-white/60">Pick your game. Every tap shows up live for everyone following along.</p>
        <InstallTip />
        <Link href="/book/practice" className="mt-6 flex items-center gap-4 rounded-2xl border-2 border-dashed border-gold/70 bg-gold/10 px-5 py-4 hover:bg-gold/20 transition">
          <span aria-hidden="true" className="grid size-11 shrink-0 place-items-center rounded-full bg-gold font-display font-black text-xl text-white">?</span>
          <span className="min-w-0 flex-1">
            <span className="block font-display font-extrabold text-lg">Practice the game sheet</span>
            <span className="block text-sm text-white/60">New to it? Run a pretend game first. Nothing saves.</span>
          </span>
          <span className="shrink-0 rounded-full bg-gold px-4 py-2 text-sm font-black text-white">Try it</span>
        </Link>
        <Suspense fallback={<div className="mt-8 h-40 rounded-3xl bg-white/5" />}><Games /></Suspense>
      </div>
    </div>
  );
}
