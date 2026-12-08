"use client";
import { useState } from "react";
import { WEEK, to12, to24, type PlayDay } from "@/lib/playdays";

/**
 * Tap the days the league plays. Each picked day gets its own start times,
 * which the schedule builder fills in for you. Sends JSON in a hidden field named `name`.
 */
export default function PlayDaysPicker({ name = "play_days", initial = [], dark = false }: { name?: string; initial?: PlayDay[]; dark?: boolean }) {
  const [days, setDays] = useState<PlayDay[]>(initial);
  const picked = (d: string) => days.some((x) => x.day === d);
  const sorted = (list: PlayDay[]) => WEEK.filter((d) => list.some((x) => x.day === d)).map((d) => list.find((x) => x.day === d)!);

  const toggle = (d: string) => setDays(picked(d) ? days.filter((x) => x.day !== d)
    // A new day starts with the same times as the first day already picked, since most leagues keep the same hours
    : sorted([...days, { day: d, times: days[0]?.times.length ? [...days[0].times] : [""] }]));
  const setTimes = (d: string, times: string[]) => setDays(days.map((x) => (x.day === d ? { ...x, times } : x)));

  const clean = days.map((x) => ({ day: x.day, times: x.times.filter(Boolean) }));
  const chip = (on: boolean) => `rounded-full px-4 py-2 text-sm font-bold border transition-colors ${on
    ? "bg-gold border-gold text-white"
    : dark ? "border-white/25 text-white/75 hover:border-white/60" : "border-ink/20 text-ink/70 hover:border-ink/50 bg-white"}`;
  const field = dark ? "rounded-xl bg-night border border-white/20 px-3 py-2.5" : "rounded-xl bg-chalk px-3 py-2.5 ring-2 ring-transparent focus:ring-royal outline-none";
  const muted = dark ? "text-white/55" : "text-ink/55";

  return (
    <fieldset>
      <legend className={`text-sm font-semibold ${dark ? "text-white/70" : "text-ink/70"}`}>Game days (pick every day you play)</legend>
      <input type="hidden" name={name} value={JSON.stringify(clean)} />
      <div className="mt-2 flex flex-wrap gap-2">
        {WEEK.map((d) => (
          <button key={d} type="button" aria-pressed={picked(d)} onClick={() => toggle(d)} className={chip(picked(d))}>{d.slice(0, 3)}</button>
        ))}
      </div>

      {days.length > 0 && (
        <ul className="mt-4 space-y-3">
          {days.map((x) => (
            <li key={x.day} className={`rounded-2xl p-4 ${dark ? "border border-white/15 bg-white/5" : "bg-chalk/60 ring-1 ring-ink/10"}`}>
              <p className="font-bold">{x.day} start times</p>
              <p className={`text-xs ${muted}`}>The schedule builder fills these in for you: the first time slot for the first game, the next for the second, and so on.</p>
              <div className="mt-2 flex flex-wrap items-end gap-2">
                {x.times.map((t, i) => (
                  <span key={i} className="flex items-center gap-1">
                    <label>
                      <span className="sr-only">{x.day} start time {i + 1}</span>
                      <input type="time" value={to24(t)} onChange={(e) => setTimes(x.day, x.times.map((v, j) => (j === i ? to12(e.target.value) : v)))} className={field} />
                    </label>
                    <button type="button" onClick={() => setTimes(x.day, x.times.filter((_, j) => j !== i))} aria-label={`Remove ${t || "this time"} on ${x.day}`}
                      className={`px-2 text-lg ${muted} hover:text-cardinal`}>×</button>
                  </span>
                ))}
                {x.times.length < 6 && (
                  <button type="button" onClick={() => setTimes(x.day, [...x.times, ""])}
                    className={`rounded-xl border border-dashed px-3 py-2.5 text-sm font-bold ${dark ? "border-gold/60 text-gold" : "border-royal/50 text-royal"}`}>+ Add a time</button>
                )}
              </div>
            </li>
          ))}
        </ul>
      )}
    </fieldset>
  );
}
