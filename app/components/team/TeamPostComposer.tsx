"use client";
import { useState, useTransition } from "react";
import { useRouter } from "next/navigation";
import { createClient } from "@/utils/supabase/client";
import { createTeamPost } from "@/app/teams/actions";

const MAX_MB = 50;

export default function TeamPostComposer({ clubId }: { clubId: number }) {
  const [file, setFile] = useState<File | null>(null);
  const [preview, setPreview] = useState<string | null>(null);
  const [kind, setKind] = useState<"highlight" | "trophy">("highlight");
  const [caption, setCaption] = useState("");
  const [msg, setMsg] = useState<{ ok: boolean; text: string } | null>(null);
  const [busy, start] = useTransition();
  const router = useRouter();
  const isVideo = !!file?.type.startsWith("video/");

  function pick(f: File | undefined) {
    setMsg(null);
    if (!f) return;
    if (f.size > MAX_MB * 1024 * 1024) { setMsg({ ok: false, text: `That file is over ${MAX_MB} MB. Trim the clip or pick a smaller one.` }); return; }
    if (preview) URL.revokeObjectURL(preview);
    setFile(f); setPreview(URL.createObjectURL(f));
  }

  async function post() {
    if (!file) return;
    const ext = (file.name.split(".").pop() || (isVideo ? "mp4" : "jpg")).toLowerCase().replace(/[^a-z0-9]/g, "");
    const path = `${clubId}/${Date.now()}-${Math.random().toString(36).slice(2, 8)}.${ext}`;
    const sb = createClient();
    const { error } = await sb.storage.from("team-media").upload(path, file, { contentType: file.type });
    if (error) { setMsg({ ok: false, text: "The upload didn't go through. Photos: JPG, PNG or WebP. Videos: MP4 or MOV." }); return; }
    const url = sb.storage.from("team-media").getPublicUrl(path).data.publicUrl;
    const res = await createTeamPost(clubId, url, isVideo ? "video" : "image", kind, caption);
    if (res.error) { await sb.storage.from("team-media").remove([path]); setMsg({ ok: false, text: res.error }); return; }
    setFile(null); setPreview(null); setCaption(""); setKind("highlight");
    setMsg({ ok: true, text: kind === "trophy" ? "Added to the trophy case." : "Posted." });
    router.refresh();
  }

  return (
    <div className="rounded-3xl border border-dashed border-white/25 bg-white/[.03] p-5">
      <p className="font-display font-extrabold text-2xl">Post a photo or clip</p>
      <p className="text-sm text-white/55">Trophy pictures, team photos, that home run you finally got on video. Up to {MAX_MB} MB.</p>
      <div className="mt-4 grid gap-4 sm:grid-cols-[200px_1fr]">
        <label className="relative grid aspect-square cursor-pointer place-items-center overflow-hidden rounded-2xl bg-white/5 ring-1 ring-white/15 hover:ring-gold">
          <input type="file" accept="image/png,image/jpeg,image/webp,image/gif,video/mp4,video/quicktime,video/webm" className="sr-only" onChange={(e) => pick(e.target.files?.[0])} />
          {preview ? (isVideo
            ? <video src={preview} className="size-full object-cover" muted playsInline />
            // eslint-disable-next-line @next/next/no-img-element
            : <img src={preview} alt="" className="size-full object-cover" />)
            : <span className="px-4 text-center text-sm font-semibold text-white/70">Tap to pick a photo or video</span>}
        </label>
        <div className="space-y-3">
          <fieldset className="flex gap-2">
            <legend className="sr-only">What kind of post</legend>
            {([["highlight", "Highlight"], ["trophy", "Trophy or title"]] as const).map(([v, t]) => (
              <label key={v} className="cursor-pointer">
                <input type="radio" name="kind" value={v} checked={kind === v} onChange={() => setKind(v)} className="peer sr-only" />
                <span className="block rounded-full px-4 py-2 text-sm font-bold ring-1 ring-white/20 peer-checked:bg-gold peer-checked:text-white peer-checked:ring-gold peer-focus-visible:ring-white">{t}</span>
              </label>
            ))}
          </fieldset>
          <label className="block"><span className="text-sm font-semibold text-white/70">Caption</span>
            <textarea value={caption} onChange={(e) => setCaption(e.target.value)} maxLength={500} rows={3} className="mt-1 w-full rounded-xl bg-night border border-white/20 px-3 py-2.5"
              placeholder={kind === "trophy" ? "2026 Summer box champs" : "OT winner against the Raw Dogs"} /></label>
          <button type="button" disabled={!file || busy} onClick={() => start(post)} className="rounded-full bg-gold text-white font-bold px-6 py-3 hover:brightness-110 disabled:opacity-50">
            {busy ? (isVideo ? "Uploading video..." : "Posting...") : "Post it"}</button>
          {msg && <p role="status" className={`text-sm font-semibold ${msg.ok ? "text-green-400" : "text-cardinal"}`}>{msg.text}</p>}
        </div>
      </div>
    </div>
  );
}
