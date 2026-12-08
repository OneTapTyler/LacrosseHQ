import { Suspense } from "react";
import PlayDaysPicker from "@/app/components/PlayDaysPicker";
import { redirect } from "next/navigation";
import { currentUser } from "@/lib/supabase";
import PageHero from "../../components/PageHero";
import { createLeague } from "../actions";
import LookPicker from "../../components/LookPicker";
import { SANCTIONS } from "@/lib/sanctions";

type SP = Promise<{ error?: string; kind?: string }>;
const input = "w-full rounded-xl bg-chalk px-4 py-3.5 text-lg outline-none ring-2 ring-transparent focus:ring-royal";
const label = "text-sm font-semibold text-ink/70";

async function LeagueForm({ searchParams }: { searchParams: SP }) {
  const user = await currentUser();
  if (!user) redirect("/login?mode=signup&next=/leagues/new");
  const { error, kind } = await searchParams;
  const pick = ["league", "tournament", "pickup"].includes(kind ?? "") ? kind : "league";
  return (
    <form action={createLeague} className="max-w-2xl mx-auto px-5 -mt-8 pb-24 relative">
      <div className="rounded-3xl bg-white p-7 shadow-[0_25px_60px_-20px_rgba(10,18,56,.4)] grid gap-5 sm:grid-cols-2">
        {error && <p className="sm:col-span-2 rounded-xl bg-cardinal/10 text-cardinal font-semibold px-4 py-3">{error}</p>}
        <fieldset className="sm:col-span-2">
          <legend className={label}>What are you listing?</legend>
          <div className="mt-2 grid grid-cols-3 gap-2">
            {[["league", "League"], ["tournament", "Tournament"], ["pickup", "Pickup game"]].map(([v, t]) => (
              <label key={v} className="cursor-pointer">
                <input type="radio" name="kind" value={v} defaultChecked={v === pick} className="peer sr-only" />
                <span className="block text-center rounded-xl ring-2 ring-ink/10 py-3 font-bold peer-checked:bg-ink peer-checked:text-white peer-checked:ring-ink peer-focus-visible:ring-gold">{t}</span>
              </label>
            ))}
          </div>
        </fieldset>
        <label className="block sm:col-span-2"><span className={label}>Name</span>
          <input name="name" required className={input} placeholder="Neshaminy Valley League" /></label>
        <label className="block sm:col-span-2"><span className={label}>Your page address</span>
          <span className="mt-0 flex items-center rounded-xl bg-chalk ring-2 ring-transparent focus-within:ring-royal">
            <span className="pl-4 text-ink/50 font-semibold">lacrossehq.app/</span>
            <input name="slug" required pattern="[a-zA-Z0-9\-]{3,40}" className="flex-1 bg-transparent py-3.5 pr-4 text-lg outline-none" placeholder="neshaminy" />
          </span></label>
        <label className="block"><span className={label}>Zip code where you play</span>
          <input name="zip" required inputMode="numeric" maxLength={5} className={input} placeholder="19020" /></label>
        <label className="block"><span className={label}>Team color</span>
          <input name="primary_color" type="color" defaultValue="#0b1f4d" className="mt-0 h-[56px] w-full rounded-xl bg-chalk px-2" /></label>
        <div className="sm:col-span-2"><PlayDaysPicker /></div>
        <label className="block"><span className={label}>Start date (tournaments)</span>
          <input name="starts_on" type="date" className={input} /></label>
        <fieldset className="sm:col-span-2">
          <legend className={label}>What do you play?</legend>
          <div className="mt-1 grid grid-cols-2 gap-3">
            {([["box", "Box lacrosse", "3 periods, indoor or rink, 5 runners and a goalie"], ["field", "Field lacrosse", "4 quarters, outdoors, 9 players and a goalie"]] as const).map(([v, t, d], i) => (
              <label key={v} className="relative block cursor-pointer">
                <input type="radio" name="format" value={v} defaultChecked={i === 0} className="peer sr-only" />
                <span className="block h-full rounded-xl border-2 border-ink/15 bg-chalk px-4 py-3 peer-checked:border-cardinal peer-checked:bg-cardinal/5 peer-focus-visible:outline peer-focus-visible:outline-3 peer-focus-visible:outline-cardinal">
                  <span className="block font-bold">{t}</span><span className="block text-sm text-ink/60">{d}</span>
                </span>
              </label>
            ))}
          </div>
        </fieldset>
        <label className="block sm:col-span-2"><span className={label}>Division</span>
          <select name="division" className={input} defaultValue="Men's Box">
            <option>Men&apos;s Box</option><option>Men&apos;s Field</option><option>Men&apos;s Masters (35+)</option><option>Men&apos;s Grand Masters (45+)</option><option>Women&apos;s</option><option>Open</option>
          </select></label>
        <div className="sm:col-span-2"><LookPicker /></div>
<label className="block sm:col-span-2"><span className={label}>Sanctioned by</span>
          <select name="sanctioned_by" className={input} defaultValue=""><option value="">Not sanctioned / independent</option>{SANCTIONS.map((s) => <option key={s}>{s}</option>)}</select></label>
        <label className="block sm:col-span-2"><span className={label}>About it</span>
          <textarea name="description" rows={3} className={input} placeholder="Number of teams, skill level, fields, fees" /></label>
        <label className="block sm:col-span-2"><span className={label}>Contact email</span>
          <input name="contact_email" type="email" defaultValue={user.email ?? ""} className={input} /></label>
        <button className="sm:col-span-2 rounded-full bg-cardinal text-white py-4 text-lg font-bold hover:bg-[#c81d2e]">Register my league</button>
      </div>
    </form>
  );
}

export default function NewLeague({ searchParams }: { searchParams: SP }) {
  return (
    <>
      <PageHero title="Register your league" sub="Bring your league, tournament or pickup game onto Lacrosse HQ. Once it is registered, players nearby can find it and join." />
      <Suspense fallback={null}><LeagueForm searchParams={searchParams} /></Suspense>
    </>
  );
}
