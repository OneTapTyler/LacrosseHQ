"use client";
import { useRef, useState, useTransition } from "react";
import { useRouter } from "next/navigation";
import { createClient } from "@/utils/supabase/client";
import { setLeagueLogo } from "@/app/leagues/settings-actions";

export default function LogoUpload({ leagueId, leaguePath, current, name, color }: { leagueId: number; leaguePath: string; current: string | null; name: string; color: string }) {
  const [url, setUrl] = useState(current);
  const [msg, setMsg] = useState<{ ok: boolean; text: string } | null>(null);
  const [busy, start] = useTransition();
  const input = useRef<HTMLInputElement>(null);
  const router = useRouter();

  async function upload(file: File) {
    if (file.size > 5 * 1024 * 1024) return setMsg({ ok: false, text: "That picture is over 5 MB. Try a smaller one." });
    const ext = (file.name.split(".").pop() || "png").toLowerCase().replace(/[^a-z]/g, "");
    const path = `${leagueId}/logo-${Date.now()}.${ext}`;
    const { error } = await createClient().storage.from("league-logos").upload(path, file, { contentType: file.type, upsert: true });
    if (error) return setMsg({ ok: false, text: "The upload didn't go through. Make sure it's a PNG, JPG or WebP." });
    const publicUrl = createClient().storage.from("league-logos").getPublicUrl(path).data.publicUrl;
    const res = await setLeagueLogo(leagueId, publicUrl, leaguePath);
    if (res.error) return setMsg({ ok: false, text: res.error });
    setUrl(publicUrl); setMsg({ ok: true, text: "New logo saved." }); router.refresh();
  }

  return (
    <div className="flex flex-col sm:flex-row sm:items-center gap-5">
      {url
        // eslint-disable-next-line @next/next/no-img-element
        ? <img src={url} alt={`${name} logo`} className="size-32 rounded-2xl object-contain bg-white ring-4 ring-white/10" />
        : <div className="size-32 rounded-2xl bg-white grid place-items-center font-display font-extrabold text-4xl" style={{ color }}>{name.slice(0, 3)}</div>}
      <div className="space-y-2">
        <input ref={input} type="file" accept="image/png,image/jpeg,image/webp,image/gif,image/svg+xml" className="sr-only" id="logo-file"
          onChange={(e) => { const f = e.target.files?.[0]; if (f) start(() => upload(f)); e.target.value = ""; }} />
        <div className="flex flex-wrap gap-2">
          <label htmlFor="logo-file" className={`cursor-pointer rounded-full bg-gold text-white font-bold px-5 py-3 hover:brightness-110 ${busy ? "opacity-60 pointer-events-none" : ""}`}>
            {busy ? "Uploading..." : url ? "Change logo" : "Upload logo"}</label>
          {url && <button type="button" disabled={busy} onClick={() => start(async () => {
            const res = await setLeagueLogo(leagueId, null, leaguePath);
            if (res.error) setMsg({ ok: false, text: res.error }); else { setUrl(null); setMsg({ ok: true, text: "Logo removed." }); router.refresh(); }
          })} className="rounded-full bg-white/10 font-bold px-5 py-3 hover:bg-white/20">Remove</button>}
        </div>
        <p className="text-sm text-white/55">Square pictures look best. PNG, JPG or WebP, up to 5 MB. It shows on your league page and in search results.</p>
        {msg && <p role="status" className={`text-sm font-semibold ${msg.ok ? "text-green-400" : "text-cardinal"}`}>{msg.text}</p>}
      </div>
    </div>
  );
}
