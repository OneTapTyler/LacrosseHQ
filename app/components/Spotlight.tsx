import Link from "next/link";
import { supabaseServer } from "@/lib/supabase";

// The homepage spotlight under the search bar. Admins edit it on /admin.
// Links starting with https:// open the partner's own site in a new tab.
export default async function Spotlight() {
  const supabase = await supabaseServer();
  const { data: s } = await supabase.from("site_spotlight").select("*").eq("id", 1).maybeSingle();
  if (!s?.enabled) return null;
  const btn = (label: string | null, url: string | null, primary: boolean) => {
    if (!label || !url) return null;
    const cls = primary
      ? "inline-flex items-center gap-2 rounded-full px-5 py-2.5 font-bold text-night hover:brightness-110"
      : "inline-flex items-center gap-2 rounded-full border border-white/25 px-5 py-2.5 font-bold text-white hover:border-white/60";
    const style = primary ? { background: s.accent } : undefined;
    return url.startsWith("https://")
      ? <a href={url} target="_blank" rel="noopener" className={cls} style={style}>{label}<span aria-hidden="true" className="text-sm">↗</span><span className="sr-only"> (opens their website)</span></a>
      : <Link href={url} className={cls} style={style}>{label}</Link>;
  };
  return (
    <aside aria-label={s.eyebrow ? `${s.eyebrow} spotlight` : "Spotlight"}
      className="relative mx-auto mt-10 w-full max-w-3xl overflow-hidden rounded-3xl border border-white/15 bg-white/[.05] text-left backdrop-blur">
      <span aria-hidden="true" className="absolute inset-y-0 left-0 w-1.5" style={{ background: s.accent }} />
      <div className="flex flex-col sm:flex-row sm:items-center gap-5 p-5 sm:p-6 pl-6 sm:pl-8">
        {s.image_url && (
          // eslint-disable-next-line @next/next/no-img-element
          <img src={s.image_url} alt="" className="size-16 sm:size-20 shrink-0 rounded-2xl bg-white object-contain p-1.5" />
        )}
        <div className="min-w-0 flex-1">
          {s.eyebrow && <p className="text-xs font-black uppercase tracking-[.2em]" style={{ color: s.accent }}>{s.eyebrow}</p>}
          <h2 className="mt-1 font-display font-extrabold text-2xl sm:text-3xl leading-tight text-white">{s.title}</h2>
          {s.body && <p className="mt-1.5 text-white/65">{s.body}</p>}
          <div className="mt-4 flex flex-wrap gap-2">
            {btn(s.primary_label, s.primary_url, true)}
            {btn(s.secondary_label, s.secondary_url, false)}
          </div>
        </div>
      </div>
    </aside>
  );
}
