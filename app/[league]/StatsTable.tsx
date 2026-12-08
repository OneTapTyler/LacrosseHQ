"use client";
import { useState } from "react";
import Link from "next/link";
import { points, type Totals } from "@/lib/lax";

type Player = Totals & { id: number; team_id: number | null; name: string; number: string | null };
type Key = "g" | "a" | "pts" | "sh" | "gb" | "ct" | "fo" | "pim" | "sv";

const COLS: { k: Key; label: string; title: string; v: (p: Player) => number }[] = [
  { k: "g", label: "G", title: "Goals", v: (p) => p.goals },
  { k: "a", label: "A", title: "Assists", v: (p) => p.assists },
  { k: "pts", label: "PTS", title: "Points", v: (p) => points(p) },
  { k: "sh", label: "SH", title: "Shots", v: (p) => p.shots },
  { k: "gb", label: "GB", title: "Ground balls", v: (p) => p.ground_balls },
  { k: "ct", label: "CT", title: "Caused turnovers", v: (p) => p.caused_turnovers },
  { k: "fo", label: "FOW", title: "Faceoffs won", v: (p) => p.faceoffs_won },
  { k: "pim", label: "PIM", title: "Penalty minutes", v: (p) => p.penalty_minutes },
  { k: "sv", label: "SV", title: "Saves", v: (p) => p.saves },
];

/** League stat sheet. Tap a stat once to sort highest first, tap it again for lowest first. */
export default function StatsTable({ players, teams, limit }: { players: Player[]; teams: Record<number, string>; limit?: number }) {
  const [sort, setSort] = useState<{ k: Key; dir: "desc" | "asc" }>({ k: "pts", dir: "desc" });
  const col = COLS.find((c) => c.k === sort.k)!;
  const rows = [...players].sort((a, b) => {
    const d = col.v(a) - col.v(b);
    return (sort.dir === "desc" ? -d : d) || points(b) - points(a) || b.goals - a.goals || a.name.localeCompare(b.name);
  }).slice(0, limit);
  if (!rows.length) return <p className="text-ink/60">No stats recorded yet.</p>;

  const click = (k: Key) => setSort((s) => (s.k === k ? { k, dir: s.dir === "desc" ? "asc" : "desc" } : { k, dir: "desc" }));
  const ariaSort = (k: Key) => (sort.k === k ? (sort.dir === "desc" ? "descending" : "ascending") : undefined);

  return (
    <div className="lt-card lt-stats border overflow-x-auto">
      <table className="w-full text-sm tabular-nums">
        <caption className="sr-only">Player stats. Tap a column to sort it, tap again to flip the order.</caption>
        <thead className="lt-th text-xs">
          <tr>
            <th scope="col" className="px-3 py-2 font-semibold text-left">Player</th>
            <th scope="col" className="px-3 py-2 font-semibold text-left">Team</th>
            {COLS.map((c) => {
              const on = sort.k === c.k;
              return (
                <th key={c.k} scope="col" aria-sort={ariaSort(c.k)} className="px-1 py-1 text-right">
                  <button type="button" onClick={() => click(c.k)} title={`Sort by ${c.title.toLowerCase()}`}
                    className={`inline-flex items-center gap-0.5 rounded-md px-2 py-1 font-semibold hover:bg-current/10 ${on ? "font-black underline decoration-2 underline-offset-4" : ""}`}>
                    {c.label}
                    <span aria-hidden="true" className={`text-[10px] ${on ? "" : "opacity-0"}`}>{sort.dir === "desc" || !on ? "▼" : "▲"}</span>
                  </button>
                </th>
              );
            })}
          </tr>
        </thead>
        <tbody>
          {rows.map((p) => (
            <tr key={p.id} className="border-t border-ink/5">
              <td className="px-3 py-2.5 font-semibold whitespace-nowrap"><Link href={`/players/${p.id}`} className="hover:underline">{p.name}</Link>{p.number && <span className="text-ink/40 font-normal"> #{p.number}</span>}</td>
              <td className="px-3 whitespace-nowrap text-ink/70">{p.team_id ? teams[p.team_id] ?? "TBA" : "FA"}</td>
              {COLS.map((c) => <td key={c.k} className={`px-3 text-right ${c.k === "pts" ? "lt-num font-bold" : ""} ${sort.k === c.k ? "font-bold" : ""}`}>{c.v(p)}</td>)}
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  );
}
