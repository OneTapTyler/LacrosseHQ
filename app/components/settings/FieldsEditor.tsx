"use client";
import { useState, useTransition } from "react";
import { useRouter } from "next/navigation";
import { saveFields } from "@/app/leagues/settings-actions";

type Park = { name: string; address: string; fields: string[] };
const box = "w-full rounded-xl bg-night border border-white/20 px-3 py-2.5";

export default function FieldsEditor({ leagueId, leaguePath, saved }: { leagueId: number; leaguePath: string; saved: Park[] }) {
  const [parks, setParks] = useState(() => saved.map((p) => ({ name: p.name, address: p.address, fields: (p.fields ?? []).join(", ") })));
  const [msg, setMsg] = useState<{ ok: boolean; text: string } | null>(null);
  const [busy, start] = useTransition();
  const router = useRouter();
  const set = (i: number, k: "name" | "address" | "fields", v: string) => setParks((all) => all.map((p, j) => (j === i ? { ...p, [k]: v } : p)));

  return (
    <div className="space-y-4">
      {parks.map((p, i) => (
        <div key={i} className="rounded-2xl bg-white/5 border border-white/15 p-4 grid gap-3 sm:grid-cols-2">
          <label className="block"><span className="text-sm font-semibold text-white/70">Park name</span>
            <input value={p.name} onChange={(e) => set(i, "name", e.target.value)} className={box} placeholder="Pennypack Park" /></label>
          <label className="block"><span className="text-sm font-semibold text-white/70">Address</span>
            <input value={p.address} onChange={(e) => set(i, "address", e.target.value)} className={box} placeholder="8500 Pine Rd, Philadelphia, PA" /></label>
          <label className="block sm:col-span-2"><span className="text-sm font-semibold text-white/70">Field names at this park, separated by commas</span>
            <input value={p.fields} onChange={(e) => set(i, "fields", e.target.value)} className={box} placeholder="Field 1, Field 2" /></label>
          <button type="button" onClick={() => setParks((all) => all.filter((_, j) => j !== i))} className="justify-self-start text-sm text-white/60 underline hover:text-white">Remove this park</button>
        </div>
      ))}
      <div className="flex flex-wrap gap-3">
        <button type="button" onClick={() => setParks((all) => [...all, { name: "", address: "", fields: "" }])} className="rounded-full bg-white/10 font-bold px-5 py-3 hover:bg-white/20">Add a park</button>
        <button type="button" disabled={busy} onClick={() => start(async () => {
          const res = await saveFields(leagueId, parks.map((p) => ({ name: p.name, address: p.address, fields: p.fields.split(",") })), leaguePath);
          if (res.error) setMsg({ ok: false, text: res.error }); else { setMsg({ ok: true, text: "Fields saved." }); router.refresh(); }
        })} className="rounded-full bg-gold text-white font-bold px-6 py-3 hover:brightness-110 disabled:opacity-60">{busy ? "Saving..." : "Save fields"}</button>
      </div>
      {msg && <p role="status" className={`text-sm font-semibold ${msg.ok ? "text-green-400" : "text-cardinal"}`}>{msg.text}</p>}
    </div>
  );
}
