import { Suspense } from "react";
import type { Metadata } from "next";
import Link from "next/link";
import { redirect } from "next/navigation";
import { supabaseServer } from "@/lib/supabase";
import { setCommissioner, saveSpotlight } from "@/app/manage/actions";

type SP = Promise<{ error?: string; notice?: string }>;
export const metadata: Metadata = { title: "Admin | Lacrosse HQ" };

async function Admin({ searchParams }: { searchParams: SP }) {
  const sp = await searchParams;
  const supabase = await supabaseServer();
  const { data: { user } } = await supabase.auth.getUser();
  if (!user) redirect("/login?next=/admin");
  const { data: isAdmin } = await supabase.rpc("is_site_admin");
  if (!isAdmin) return <p className="mt-8 text-white/70">This page is only for Lacrosse HQ admins.</p>;

  const { data: leagues } = await supabase.from("leagues").select("id, name, slug, city, state, commissioner_id").order("name");
  const ids = [...new Set((leagues ?? []).map((l) => l.commissioner_id).filter(Boolean))] as string[];
  const { data: profiles } = await supabase.from("profiles").select("id, display_name").in("id", ids.length ? ids : ["00000000-0000-0000-0000-000000000000"]);
  const { data: spot } = await supabase.from("site_spotlight").select("*").eq("id", 1).maybeSingle();
  const box = "mt-1 w-full rounded-xl bg-night border border-white/20 px-4 py-3";
  const lbl = "text-sm font-semibold text-white/70";
  const nameOf = (id: string | null) => (id ? (profiles ?? []).find((p) => p.id === id)?.display_name ?? "Player without a profile name" : "Not chosen yet");

  return (
    <>
      <p className="mt-2 text-white/60">Pick the commissioner for each league. The commissioner names up to 3 managers per team.</p>
      {sp.error && <p role="alert" className="mt-5 rounded-2xl bg-cardinal/20 border border-cardinal px-5 py-3 font-semibold">{sp.error}</p>}
      {sp.notice && <p role="status" className="mt-5 rounded-2xl bg-white/10 border border-white/20 px-5 py-3 font-semibold">{sp.notice}</p>}
      <form id="spotlight" action={saveSpotlight} className="scroll-mt-28 mt-8 rounded-3xl glass border border-white/15 p-6 grid gap-4 sm:grid-cols-2">
        <div className="sm:col-span-2 flex flex-wrap items-start justify-between gap-3">
          <div>
            <h2 className="font-display font-extrabold text-3xl">Homepage spotlight</h2>
            <p className="text-white/60">The box right under the search bar on the homepage. Use it for tournaments now, and for a partner like USA Lacrosse later: put their name in the title and their events page (https://...) in the main button. Outside links open in a new tab.</p>
          </div>
          <label className="flex items-center gap-2 rounded-full bg-white/10 px-4 py-2 font-bold"><input type="checkbox" name="enabled" defaultChecked={spot?.enabled ?? true} className="size-4 accent-[#e8243c]" />Show on homepage</label>
        </div>
        <label className="block"><span className={lbl}>Small label above the title</span><input name="eyebrow" maxLength={40} defaultValue={spot?.eyebrow ?? ""} className={box} placeholder="Tournaments" /></label>
        <label className="block"><span className={lbl}>Title</span><input name="title" required maxLength={90} defaultValue={spot?.title ?? ""} className={box} /></label>
        <label className="block sm:col-span-2"><span className={lbl}>Text (one or two sentences)</span><textarea name="body" rows={2} maxLength={300} defaultValue={spot?.body ?? ""} className={box} /></label>
        <label className="block"><span className={lbl}>Main button text</span><input name="primary_label" maxLength={40} defaultValue={spot?.primary_label ?? ""} className={box} /></label>
        <label className="block"><span className={lbl}>Main button link (https://... or /page)</span><input name="primary_url" maxLength={500} defaultValue={spot?.primary_url ?? ""} className={box} /></label>
        <label className="block"><span className={lbl}>Second button text (optional)</span><input name="secondary_label" maxLength={40} defaultValue={spot?.secondary_label ?? ""} className={box} /></label>
        <label className="block"><span className={lbl}>Second button link</span><input name="secondary_url" maxLength={500} defaultValue={spot?.secondary_url ?? ""} className={box} /></label>
        <label className="block"><span className={lbl}>Logo or picture link (optional, https://...)</span><input name="image_url" maxLength={500} defaultValue={spot?.image_url ?? ""} className={box} /></label>
        <label className="block"><span className={lbl}>Accent color</span><input name="accent" type="color" defaultValue={spot?.accent ?? "#e8243c"} className="mt-1 h-[50px] w-full rounded-xl bg-night border border-white/20 px-2" /></label>
        <div className="sm:col-span-2"><button className="rounded-full bg-gold text-white font-bold px-6 py-3 hover:brightness-110">Save spotlight</button></div>
      </form>

      <h2 className="mt-12 font-display font-extrabold text-3xl">Leagues and commissioners</h2>
      <ul className="mt-4 space-y-4">
        {(leagues ?? []).map((l) => (
          <li key={l.id} className="rounded-3xl glass border border-white/15 p-5 grid gap-4 md:grid-cols-[1fr_1.2fr] md:items-center">
            <div>
              <Link href={`/${l.slug ?? l.id}`} className="font-display font-extrabold text-2xl hover:text-gold">{l.name}</Link>
              <p className="text-sm text-white/55">{l.city}, {l.state} · Commissioner: <span className="font-semibold text-white/80">{nameOf(l.commissioner_id)}</span></p>
              <Link href={`/${l.slug ?? l.id}/manage`} className="mt-1 inline-block text-sm underline">Schedule, managers and book access</Link>
            </div>
            <form action={setCommissioner} className="flex flex-col sm:flex-row gap-2">
              <input type="hidden" name="league_id" value={l.id} /><input type="hidden" name="path" value="/admin" />
              <label className="flex-1"><span className="sr-only">New commissioner&apos;s email for {l.name}</span>
                <input type="email" name="email" required placeholder="New commissioner's email" className="w-full rounded-xl bg-night border border-white/20 px-4 py-3" /></label>
              <button className="rounded-xl bg-gold text-white font-bold px-5 py-3 hover:brightness-110">Set commissioner</button>
            </form>
          </li>
        ))}
      </ul>
    </>
  );
}

export default function AdminPage({ searchParams }: { searchParams: SP }) {
  return (
    <div className="bg-night text-white min-h-screen">
      <div className="max-w-5xl mx-auto px-5 pt-32 pb-24">
        <h1 className="font-display font-black italic text-5xl sm:text-6xl leading-none">Lacrosse HQ admin</h1>
        <Suspense fallback={<div className="mt-8 h-64 rounded-3xl bg-white/5" />}><Admin searchParams={searchParams} /></Suspense>
      </div>
    </div>
  );
}
