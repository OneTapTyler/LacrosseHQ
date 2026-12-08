"use client";
import { useState, useTransition } from "react";
import { useRouter } from "next/navigation";
import { createClient } from "@/utils/supabase/client";
import { setTeamLogo } from "@/app/teams/actions";

export default function TeamLogoButton({ clubId, hasLogo }: { clubId: number; hasLogo: boolean }) {
  const [msg, setMsg] = useState<string | null>(null);
  const [busy, start] = useTransition();
  const router = useRouter();

  async function upload(file: File) {
    if (file.size > 5 * 1024 * 1024) return setMsg("Logos need to be under 5 MB.");
    const ext = (file.name.split(".").pop() || "png").toLowerCase().replace(/[^a-z]/g, "");
    const path = `${clubId}/logo-${Date.now()}.${ext}`;
    const sb = createClient();
    const { error } = await sb.storage.from("team-media").upload(path, file, { contentType: file.type });
    if (error) return setMsg("The upload didn't go through.");
    const res = await setTeamLogo(clubId, sb.storage.from("team-media").getPublicUrl(path).data.publicUrl);
    if (res.error) return setMsg(res.error);
    setMsg(null); router.refresh();
  }

  return (
    <div className="flex flex-wrap items-center gap-3">
      <label className={`cursor-pointer rounded-full bg-white/10 px-4 py-2 text-sm font-bold hover:bg-white/20 ${busy ? "opacity-60 pointer-events-none" : ""}`}>
        <input type="file" accept="image/png,image/jpeg,image/webp,image/svg+xml" className="sr-only" onChange={(e) => { const f = e.target.files?.[0]; if (f) start(() => upload(f)); e.target.value = ""; }} />
        {busy ? "Uploading..." : hasLogo ? "Change team logo" : "Upload team logo"}
      </label>
      {hasLogo && <button type="button" disabled={busy} onClick={() => start(async () => { const r = await setTeamLogo(clubId, null); if (r.error) setMsg(r.error); else router.refresh(); })}
        className="text-sm text-white/60 underline hover:text-white">Remove logo</button>}
      {msg && <span role="status" className="text-sm font-semibold text-cardinal">{msg}</span>}
    </div>
  );
}
