import { Suspense } from "react";
import type { Metadata } from "next";
import Link from "next/link";
import { notFound, redirect } from "next/navigation";
import { supabaseServer } from "@/lib/supabase";
import LookPicker from "@/app/components/LookPicker";
import LogoUpload from "@/app/components/settings/LogoUpload";
import DivisionsEditor from "@/app/components/settings/DivisionsEditor";
import FieldsEditor from "@/app/components/settings/FieldsEditor";
import { SANCTIONS } from "@/lib/sanctions";
import PlayDaysPicker from "@/app/components/PlayDaysPicker";
import { readPlayDays } from "@/lib/playdays";
import { saveBasics, saveLocation, saveGameInfo, saveLookAndColors, saveLeagueRules, addTeam, renameTeams, retireTeam, restoreTeam } from "@/app/leagues/settings-actions";

type P = Promise<{ league: string }>;
type SP = Promise<{ saved?: string; error?: string }>;

export const metadata: Metadata = { title: "League settings | Lacrosse HQ" };

const SECTIONS = [["logo", "Logo"], ["basics", "Name and info"], ["location", "Location"], ["games", "Game days"], ["look", "Look and colors"], ["divisions", "Divisions"], ["teams", "Teams"], ["fields", "Fields"], ["rules", "Rules"]] as const;
const box = "mt-1 w-full rounded-xl bg-night border border-white/20 px-4 py-3";
const lbl = "text-sm font-semibold text-white/70";
const saveBtn = "rounded-full bg-gold text-white font-bold px-6 py-3 hover:brightness-110";

function Section({ id, title, sub, saved, children }: { id: string; title: string; sub?: string; saved?: boolean; children: React.ReactNode }) {
  return (
    <section id={id} className="scroll-mt-40 rounded-3xl glass border border-white/15 p-5 sm:p-7">
      <div className="flex flex-wrap items-baseline justify-between gap-2">
        <h2 className="font-display font-extrabold text-3xl">{title}</h2>
        {saved && <p role="status" className="rounded-full bg-green-500/15 px-3 py-1 text-sm font-bold text-green-400">Saved</p>}
      </div>
      {sub && <p className="mt-1 text-white/60">{sub}</p>}
      <div className="mt-5">{children}</div>
    </section>
  );
}

async function Settings({ params, searchParams }: { params: P; searchParams: SP }) {
  const key = (await params).league;
  const sp = await searchParams;
  const supabase = await supabaseServer();
  const q = () => supabase.from("leagues").select("*");
  let league = (await q().eq("slug", key.toLowerCase()).maybeSingle()).data;
  if (!league && /^\d+$/.test(key)) league = (await q().eq("id", key).maybeSingle()).data;
  if (!league) notFound();
  const leaguePath = `/${league.slug ?? league.id}`;
  const path = `${leaguePath}/settings`;
  const { data: { user } } = await supabase.auth.getUser();
  if (!user) redirect(`/login?next=${encodeURIComponent(path)}`);
  const { data: runs } = await supabase.rpc("can_run_league", { lid: league.id });
  if (!runs) return <p className="mt-8 text-white/70">Only the owner of {league.name} can change its settings. <Link href={leaguePath} className="underline">Back to the league</Link></p>;

  const { data: teamRows } = await supabase.from("league_teams").select("id, name, division, retired_at, club_id").eq("league_id", league.id).order("name");
  const allTeams = (teamRows ?? []) as { id: number; name: string; division: string | null; retired_at: string | null; club_id: number | null }[];
  const teams = allTeams.filter((t) => !t.retired_at);
  const retired = allTeams.filter((t) => t.retired_at);
  const color = league.primary_color || "#1f4fbf";
  const hidden = (<><input type="hidden" name="league_id" value={league.id} /><input type="hidden" name="path" value={path} /><input type="hidden" name="league_path" value={leaguePath} /></>);
  const ok = (s: string) => sp.saved === s;

  return (
    <>
      <p className="mt-2 text-white/60">{league.name}. Only you and Lacrosse HQ admins can see this page. <Link href={leaguePath} className="font-semibold text-white underline">Back to the league</Link></p>
      {sp.error && <p role="alert" className="mt-5 rounded-2xl bg-cardinal/20 border border-cardinal px-5 py-3 font-semibold">{sp.error}</p>}

      <nav aria-label="Settings sections" className="sticky top-[72px] z-30 -mx-5 mt-6 bg-night/90 backdrop-blur border-y border-white/10 px-5">
        <div className="flex gap-1 overflow-x-auto py-2 [scrollbar-width:none]">
          {SECTIONS.map(([id, label]) => <a key={id} href={`#${id}`} className="shrink-0 rounded-full px-4 py-2 text-sm font-semibold text-white/75 hover:bg-white/10 hover:text-white">{label}</a>)}
        </div>
      </nav>

      <div className="mt-8 space-y-6">
        <Section id="logo" title="League logo">
          <LogoUpload leagueId={league.id} leaguePath={leaguePath} current={league.logo_url} name={league.name} color={color} />
        </Section>

        <Section id="basics" title="Name and info" sub="This is what players see at the top of your league page and in search results." saved={ok("basics")}>
          <form action={saveBasics} className="grid gap-4">
            {hidden}
            <label className="block"><span className={lbl}>League name</span><input name="name" required maxLength={80} defaultValue={league.name} className={box} /></label>
            <label className="block"><span className={lbl}>Short tagline under the name</span><input name="tagline" maxLength={120} defaultValue={league.tagline ?? ""} className={box} placeholder="Philly men's box lacrosse" /></label>
            <label className="block"><span className={lbl}>Box or field (sets periods or quarters on the game sheet)</span>
              <select name="format" defaultValue={league.format === "field" ? "field" : "box"} className={box}><option value="box">Box lacrosse (3 periods)</option><option value="field">Field lacrosse (4 quarters)</option></select></label>
            <label className="block"><span className={lbl}>Sanctioned by (shows as a badge in search, and players can filter by it)</span>
              <select name="sanctioned_by" defaultValue={league.sanctioned_by ?? ""} className={box}><option value="">Not sanctioned / independent</option>{SANCTIONS.map((s) => <option key={s}>{s}</option>)}</select></label>
            <label className="block"><span className={lbl}>About the league</span><textarea name="description" rows={4} maxLength={2000} defaultValue={league.description ?? ""} className={box} placeholder="Number of teams, skill level, fees, how to join" /></label>
            <label className="block"><span className={lbl}>League news (shows at the top of your home page; leave empty to hide)</span><textarea name="news" rows={3} maxLength={1000} defaultValue={league.news ?? ""} className={box} placeholder="Rainout this Sunday. Makeup games next week." /></label>
            <button className={`${saveBtn} justify-self-start`}>Save name and info</button>
          </form>
        </Section>

        <Section id="location" title="Location" sub="Your zip code is how players find you when they search Lacrosse HQ. Change it and search results update right away." saved={ok("location")}>
          <form action={saveLocation} className="grid gap-4 sm:grid-cols-2">
            {hidden}
            <label className="block"><span className={lbl}>Zip code where you play</span><input name="zip" required inputMode="numeric" maxLength={5} pattern="\d{5}" defaultValue={league.zip ?? ""} className={box} /></label>
            <label className="block"><span className={lbl}>Town name to show (optional)</span><input name="city" maxLength={60} defaultValue={league.city ?? ""} className={box} placeholder="Filled in from the zip code" /></label>
            <p className="sm:col-span-2 text-sm text-white/55">Right now players see: <span className="font-semibold text-white/80">{league.city}, {league.state} {league.zip}</span></p>
            <button className={`${saveBtn} justify-self-start`}>Save location</button>
          </form>
        </Section>

        <Section id="games" title="Game days and contact" saved={ok("games")}>
          <form action={saveGameInfo} className="grid gap-4 sm:grid-cols-2">
            {hidden}
            <div className="sm:col-span-2"><PlayDaysPicker dark initial={readPlayDays(league.play_days, league.play_day)} /></div>
            <label className="block sm:col-span-2"><span className={lbl}>Game days as players see them (leave blank and we&apos;ll write it for you, like &quot;Tue &amp; Thu&quot;)</span><input name="game_nights" maxLength={80} defaultValue={league.game_nights ?? ""} className={box} placeholder="Tuesday nights" /></label>
            <label className="block"><span className={lbl}>Contact email</span><input name="contact_email" type="email" maxLength={200} defaultValue={league.contact_email ?? ""} className={box} /></label>
            <label className="block"><span className={lbl}>Facebook group link</span><input name="facebook_url" type="url" maxLength={300} defaultValue={league.facebook_url ?? ""} className={box} placeholder="https://facebook.com/groups/..." /></label>
            <button className={`${saveBtn} justify-self-start`}>Save game days</button>
          </form>
        </Section>

        <Section id="look" title="Look and colors" sub="Your colors show across your league page. The look changes the home page, standings and stats." saved={ok("look")}>
          <form action={saveLookAndColors} className="space-y-5">
            {hidden}
            <div className="grid gap-4 sm:grid-cols-2">
              <label className="block"><span className={lbl}>Main color</span><input name="primary_color" type="color" defaultValue={color} className="mt-1 h-14 w-full rounded-xl bg-night border border-white/20 px-2" /></label>
              <label className="block"><span className={lbl}>Second color</span><input name="accent_color" type="color" defaultValue={league.accent_color || "#e8243c"} className="mt-1 h-14 w-full rounded-xl bg-night border border-white/20 px-2" /></label>
            </div>
            <LookPicker dark value={league.theme ?? "classic"} color={color} accent={league.accent_color || "#e8243c"} />
            <button className={saveBtn}>Save look and colors</button>
          </form>
        </Section>

        <Section id="divisions" title="Divisions" sub="Name your divisions and tap which teams play in each one. Standings split up by division.">
          <DivisionsEditor leagueId={league.id} leaguePath={leaguePath} saved={(league.divisions ?? []) as string[]} teams={teams} />
        </Section>

        <Section id="teams" title="Teams" sub="Retiring a team takes it out of standings, the schedule builder and the join list. Its games, stats and team page stay. You can bring it back any time." saved={ok("teams")}>
          {teams.length > 0 && (
            <form action={renameTeams} className="grid gap-3 sm:grid-cols-2">
              {hidden}
              {teams.map((t) => (
                <div key={t.id}>
                  <label className="block"><span className={lbl}>{t.division ? `${t.division} Division` : "No division"}</span><input name={`team_${t.id}`} defaultValue={t.name} maxLength={60} required className={box} /></label>
                  <div className="mt-1 flex gap-4 text-sm">
                    <Link href={`/teams/${t.club_id}`} className="text-white/60 underline hover:text-white">Team page</Link>
                    <button formAction={retireTeam} formNoValidate name="team_id" value={t.id} className="text-white/60 underline hover:text-cardinal">Retire team</button>
                  </div>
                </div>
              ))}
              <button className={`${saveBtn} justify-self-start sm:col-span-2`}>Save team names</button>
            </form>
          )}
          <form action={addTeam} className={`${teams.length ? "mt-6 border-t border-white/10 pt-6" : ""} grid gap-3 sm:grid-cols-[1fr_auto_auto] sm:items-end`}>
            {hidden}
            <label className="block"><span className={lbl}>Add a team</span><input name="team_name" maxLength={60} required className={box} placeholder="Team name" /></label>
            {(league.divisions ?? []).length > 0 && <label className="block"><span className={lbl}>Division</span>
              <select name="division" className={box}><option value="">None yet</option>{(league.divisions as string[]).map((d) => <option key={d}>{d}</option>)}</select></label>}
            <button className="rounded-full bg-white/10 font-bold px-5 py-3 hover:bg-white/20">Add team</button>
          </form>
          {retired.length > 0 && (
            <div className="mt-6 border-t border-white/10 pt-6">
              <h3 className="text-sm font-bold uppercase tracking-wider text-white/50">Retired teams</h3>
              <ul className="mt-3 divide-y divide-white/10 rounded-2xl bg-white/5 border border-white/15">
                {retired.map((t) => (
                  <li key={t.id} className="flex flex-wrap items-center justify-between gap-3 px-4 py-3">
                    <span><span className="font-semibold">{t.name}</span> <span className="text-sm text-white/50">retired {new Date(t.retired_at!).toLocaleDateString("en-US", { month: "short", day: "numeric", year: "numeric" })}</span></span>
                    <form action={restoreTeam}>{hidden}<input type="hidden" name="team_id" value={t.id} />
                      <button className="rounded-full bg-gold text-white font-bold px-4 py-2 text-sm hover:brightness-110">Bring back to active</button></form>
                  </li>
                ))}
              </ul>
            </div>
          )}
        </Section>

        <Section id="fields" title="Fields" sub="Where you play. Each park gets a Directions link on your league page.">
          <FieldsEditor leagueId={league.id} leaguePath={leaguePath} saved={(league.fields ?? []) as { name: string; address: string; fields: string[] }[]} />
        </Section>

        <Section id="rules" title="Rules" saved={ok("rules")}>
          <form action={saveLeagueRules} className="space-y-3">
            {hidden}
            <label className="block"><span className={lbl}>Start each rule on its own line</span>
              <textarea name="rules" rows={12} maxLength={20000} defaultValue={league.rules ?? ""} className={`${box} font-sans`} placeholder={"1. Three 20-minute periods, running clock until the last 2 minutes.\n2. 30-second shot clock.\n3. Ties after regulation go to a 5-minute sudden-death OT."} /></label>
            <button className={saveBtn}>Save rules</button>
          </form>
        </Section>
      </div>
    </>
  );
}

export default function SettingsPage({ params, searchParams }: { params: P; searchParams: SP }) {
  return (
    <div className="bg-night text-white min-h-screen">
      <div className="max-w-5xl mx-auto px-5 pt-32 pb-24">
        <h1 className="font-display font-black italic text-5xl sm:text-6xl leading-none">League settings</h1>
        <Suspense fallback={<div className="mt-8 h-64 rounded-3xl bg-white/5" />}><Settings params={params} searchParams={searchParams} /></Suspense>
      </div>
    </div>
  );
}
