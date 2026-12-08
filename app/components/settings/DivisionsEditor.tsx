"use client";
import { useState, useTransition } from "react";
import { useRouter } from "next/navigation";
import { saveDivisions } from "@/app/leagues/settings-actions";

type Team = { id: number; name: string; division: string | null };
type Div = { key: number; name: string; teamIds: number[] };

const SUGGESTED = ["East", "Northeast", "Southwest"];

export default function DivisionsEditor({ leagueId, leaguePath, saved, teams }: { leagueId: number; leaguePath: string; saved: string[]; teams: Team[] }) {
  const fresh = saved.length === 0;
  const [divs, setDivs] = useState<Div[]>(() =>
    (fresh ? SUGGESTED : saved).map((name, i) => ({ key: i, name, teamIds: teams.filter((t) => t.division === name).map((t) => t.id) })));
  const [nextKey, setNextKey] = useState(100);
  const [msg, setMsg] = useState<{ ok: boolean; text: string } | null>(null);
  const [busy, start] = useTransition();
  const router = useRouter();

  const whereIs = (teamId: number) => divs.find((d) => d.teamIds.includes(teamId));
  const toggle = (key: number, teamId: number) => setDivs((all) => all.map((d) =>
    d.key === key ? { ...d, teamIds: d.teamIds.includes(teamId) ? d.teamIds.filter((x) => x !== teamId) : [...d.teamIds, teamId] }
      : { ...d, teamIds: d.teamIds.filter((x) => x !== teamId) }));
  const unassigned = teams.filter((t) => !whereIs(t.id));

  return (
    <div>
      {fresh && <p className="mb-4 rounded-2xl bg-white/5 border border-white/15 px-4 py-3 text-white/75">These are starter divisions. Rename them, add more, or remove them all if your league plays as one group. Nothing changes until you save.</p>}
      <div className="grid gap-4 md:grid-cols-2">
        {divs.map((d) => (
          <section key={d.key} className="rounded-2xl bg-white/5 border border-white/15 p-4">
            <div className="flex items-center gap-2">
              <label className="flex-1"><span className="sr-only">Division name</span>
                <input value={d.name} maxLength={40} onChange={(e) => setDivs((all) => all.map((x) => (x.key === d.key ? { ...x, name: e.target.value } : x)))}
                  className="w-full rounded-xl bg-night border border-white/20 px-3 py-2.5 font-display font-extrabold text-xl" placeholder="Division name" /></label>
              <button type="button" onClick={() => setDivs((all) => all.filter((x) => x.key !== d.key))} className="rounded-full px-3 py-2 text-sm text-white/60 underline hover:text-white">Remove</button>
            </div>
            <p className="mt-3 text-xs font-bold uppercase tracking-wider text-white/45">Tap the teams in this division ({d.teamIds.length})</p>
            {teams.length ? (
              <div className="mt-2 flex flex-wrap gap-2">
                {teams.map((t) => {
                  const here = d.teamIds.includes(t.id); const other = !here ? whereIs(t.id) : undefined;
                  return (
                    <button key={t.id} type="button" aria-pressed={here} onClick={() => toggle(d.key, t.id)}
                      className={`rounded-full px-3 py-1.5 text-sm font-semibold ring-1 ${here ? "bg-gold text-white ring-gold" : other ? "text-white/35 ring-white/10 hover:text-white/70" : "text-white/85 ring-white/25 hover:ring-white/60"}`}>
                      {t.name}{other && <span className="ml-1 text-[11px] font-normal">({other.name || "unnamed"})</span>}
                    </button>
                  );
                })}
              </div>
            ) : <p className="mt-2 text-sm text-white/55">Add teams below first, then come back here.</p>}
          </section>
        ))}
      </div>
      <div className="mt-4 flex flex-wrap items-center gap-3">
        <button type="button" onClick={() => { setDivs((all) => [...all, { key: nextKey, name: "", teamIds: [] }]); setNextKey((k) => k + 1); }}
          className="rounded-full bg-white/10 font-bold px-5 py-3 hover:bg-white/20">Add a division</button>
        <button type="button" disabled={busy} onClick={() => start(async () => {
          const res = await saveDivisions(leagueId, divs.map(({ name, teamIds }) => ({ name, teamIds })), leaguePath);
          if (res.error) setMsg({ ok: false, text: res.error }); else { setMsg({ ok: true, text: "Divisions saved. Standings now show them." }); router.refresh(); }
        })} className="rounded-full bg-gold text-white font-bold px-6 py-3 hover:brightness-110 disabled:opacity-60">{busy ? "Saving..." : "Save divisions"}</button>
        {unassigned.length > 0 && divs.length > 0 && <span className="text-sm text-white/55">Not in a division yet: {unassigned.map((t) => t.name).join(", ")}</span>}
      </div>
      {msg && <p role="status" className={`mt-3 text-sm font-semibold ${msg.ok ? "text-green-400" : "text-cardinal"}`}>{msg.text}</p>}
    </div>
  );
}
