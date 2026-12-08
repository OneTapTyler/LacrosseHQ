import { Suspense } from "react";
import { ALL_POSITIONS } from "@/lib/lax";
import { redirect } from "next/navigation";
import { supabaseServer } from "@/lib/supabase";
import PageHero from "../components/PageHero";
import { saveProfile } from "./actions";

type SP = Promise<{ next?: string; error?: string }>;
const input = "w-full rounded-xl bg-chalk px-4 py-3.5 text-lg outline-none ring-2 ring-transparent focus:ring-royal";
const POSITIONS = ALL_POSITIONS;

async function ProfileForm({ searchParams }: { searchParams: SP }) {
  const { next = "", error } = await searchParams;
  const supabase = await supabaseServer();
  const { data: { user } } = await supabase.auth.getUser();
  if (!user) redirect(`/login?mode=signup&next=${encodeURIComponent("/profile")}`);
  const { data: p } = await supabase.from("profiles").select("*").eq("id", user.id).maybeSingle();
  // Names typed at sign-up wait here until the first save
  const meta = (user.user_metadata ?? {}) as { first_name?: string; nickname?: string; last_name?: string };

  return (
    <form action={saveProfile} className="max-w-2xl mx-auto px-5 -mt-8 pb-24 relative">
      <div className="rounded-3xl bg-white p-7 shadow-[0_25px_60px_-20px_rgba(10,18,56,.4)] grid gap-5 sm:grid-cols-2">
        {error && <p className="sm:col-span-2 rounded-xl bg-cardinal/10 text-cardinal font-semibold px-4 py-3">{error}</p>}
        <input type="hidden" name="next" value={next} />
        <div className="sm:col-span-2 grid gap-4 sm:grid-cols-3">
          <label className="block"><span className="text-sm font-semibold text-ink/70">First name</span>
            <input name="first_name" required maxLength={40} defaultValue={p?.first_name ?? meta.first_name ?? ""} placeholder="Mike" className={input} /></label>
          <label className="block"><span className="text-sm font-semibold text-ink/70">Nickname <span className="font-normal text-ink/45">(optional)</span></span>
            <input name="nickname" maxLength={40} defaultValue={p?.nickname ?? meta.nickname ?? ""} placeholder="Big Mike" className={input} /></label>
          <label className="block"><span className="text-sm font-semibold text-ink/70">Last name</span>
            <input name="last_name" required maxLength={40} defaultValue={p?.last_name ?? meta.last_name ?? ""} placeholder="Russo" className={input} /></label>
          <p className="sm:col-span-3 -mt-2 text-xs text-ink/50">Your name shows as first, &quot;nickname&quot;, last, like Mike &quot;Big Mike&quot; Russo.</p>
        </div>
        <label className="block"><span className="text-sm font-semibold text-ink/70">Jersey number</span>
          <input name="jersey_number" maxLength={3} defaultValue={p?.jersey_number ?? ""} placeholder="24" className={input} /></label>
        <label className="block"><span className="text-sm font-semibold text-ink/70">Position</span>
          <select name="position" defaultValue={p?.position ?? ""} className={input}>
            <option value="">Choose one</option>{POSITIONS.map((x) => <option key={x}>{x}</option>)}
          </select></label>
        <label className="block"><span className="text-sm font-semibold text-ink/70">Shoots</span>
          <select name="shoots" defaultValue={p?.shoots ?? ""} className={input}><option value="">Choose one</option><option value="R">Right</option><option value="L">Left</option></select></label>
        <label className="block sm:col-span-2"><span className="text-sm font-semibold text-ink/70">Hometown</span>
          <input name="hometown" defaultValue={p?.hometown ?? ""} placeholder="Bensalem, PA" className={input} /></label>
        <button className="sm:col-span-2 rounded-full bg-cardinal text-white py-4 text-lg font-bold hover:bg-[#c81d2e]">{p ? "Save profile" : "Create my profile"}</button>
      </div>
    </form>
  );
}

export default function ProfilePage({ searchParams }: { searchParams: SP }) {
  return (
    <>
      <PageHero title="Your player profile" sub="This is what teammates and other leagues see. Your stats from every league you join show up here." />
      <Suspense fallback={null}><ProfileForm searchParams={searchParams} /></Suspense>
    </>
  );
}
