"use client";
import { useMemo, useState, useTransition } from "react";
import { useRouter } from "next/navigation";
import { addScheduleDay, deleteScheduledGame, type NewGame } from "@/app/manage/schedule-actions";
import { WEEK, type PlayDay } from "@/lib/playdays";

type Team = { id: number; name: string };
type Existing = { id: number; game_date: string; game_time: string | null; field: string | null; home_team_id: number; away_team_id: number; status: string };
type Row = { away: number; home: number; field: string; time: string; extra: boolean };

// New rows take that day's saved start times in order: first matchup gets the first slot, and so on
const blank = (times: string[], extra = false, n = 0): Row => ({ away: 0, home: 0, field: "", time: times[Math.min(n, Math.max(0, times.length - 1))] ?? "", extra });

// Dates are handled as plain YYYY-MM-DD strings at noon UTC so time zones never shift the day.
const toDate = (s: string) => new Date(`${s}T12:00:00Z`);
const fmt = (d: Date) => d.toISOString().slice(0, 10);
const addDays = (s: string, n: number) => { const d = toDate(s); d.setUTCDate(d.getUTCDate() + n); return fmt(d); };
const nice = (s: string) => toDate(s).toLocaleDateString("en-US", { weekday: "long", month: "long", day: "numeric", year: "numeric", timeZone: "UTC" });

/** The next game day on or after today (today counts if the league plays today). */
function upcoming(dows: Set<number>) {
  const today = new Date().toLocaleDateString("en-CA", { timeZone: "America/New_York" });
  for (let i = 0; i < 7; i++) if (dows.has(toDate(addDays(today, i)).getUTCDay())) return addDays(today, i);
  return today;
}

/** The next (dir 1) or previous (dir -1) game day from a date. */
function step(date: string, dir: 1 | -1, dows: Set<number>) {
  for (let i = 1; i <= 7; i++) { const d = addDays(date, i * dir); if (dows.has(toDate(d).getUTCDay())) return d; }
  return addDays(date, 7 * dir);
}

function TeamSelect({ label, value, teams, taken, onChange }: { label: string; value: number; teams: Team[]; taken: Set<number>; onChange: (v: number) => void }) {
  return (
    <label className="block">
      <span className="block text-xs font-bold uppercase tracking-wider text-white/55">{label}</span>
      <select value={value || ""} onChange={(e) => onChange(Number(e.target.value))}
        className="mt-1 w-full rounded-xl bg-night border border-white/20 px-3 py-3 font-semibold">
        <option value="">Select a team</option>
        {teams.filter((t) => t.id === value || !taken.has(t.id)).map((t) => <option key={t.id} value={t.id}>{t.name}</option>)}
      </select>
    </label>
  );
}

function Matchups({ rows, setRows, teams, fields, times, listId }: { rows: Row[]; setRows: (r: Row[]) => void; teams: Team[]; fields: string[]; times: string[]; listId: string }) {
  const update = (i: number, patch: Partial<Row>) => {
    const next = rows.map((r, j) => (j === i ? { ...r, ...patch } : r));
    // When the last regular matchup is filled in and at least two teams are left, open a fresh one underneath.
    const regular = next.filter((r) => !r.extra);
    const used = new Set(regular.flatMap((r) => [r.away, r.home]).filter(Boolean));
    const last = regular[regular.length - 1];
    if (last && last.away && last.home && teams.length - used.size >= 2) next.splice(next.indexOf(last) + 1, 0, blank(times, false, regular.length));
    setRows(next);
  };
  let n = 0;
  return (
    <ol className="mt-5 space-y-3">
      {rows.map((r, i) => {
        // Regular matchups hide teams already picked in other regular matchups. Extra games show every team.
        const takenFor = (other: number) => new Set(r.extra ? [other] : rows.flatMap((o, j) => (j === i ? [other] : o.extra ? [] : [o.away, o.home])).filter(Boolean));
        const label = r.extra ? "Extra game" : `Game ${++n}`;
        return (
          <li key={i} className={`rounded-2xl border p-4 ${r.extra ? "border-gold/40 bg-gold/5" : "border-white/15 bg-white/5"}`}>
            <div className="flex items-center justify-between">
              <span className="text-sm font-bold text-gold">{label}</span>
              {rows.length > 1 && <button type="button" onClick={() => setRows(rows.filter((_, j) => j !== i))} className="text-sm text-white/60 underline hover:text-white">Remove</button>}
            </div>
            <div className="mt-2 grid gap-3 sm:grid-cols-2">
              <TeamSelect label="Away team" value={r.away} teams={teams} taken={takenFor(r.home)} onChange={(v) => update(i, { away: v })} />
              <TeamSelect label="Home team" value={r.home} teams={teams} taken={takenFor(r.away)} onChange={(v) => update(i, { home: v })} />
              <label className="block">
                <span className="block text-xs font-bold uppercase tracking-wider text-white/55">Field (optional)</span>
                <select value={r.field} onChange={(e) => update(i, { field: e.target.value })} className="mt-1 w-full rounded-xl bg-night border border-white/20 px-3 py-3">
                  <option value="">No field yet</option>
                  {fields.map((f) => <option key={f} value={f}>{f}</option>)}
                </select>
              </label>
              <label className="block">
                <span className="block text-xs font-bold uppercase tracking-wider text-white/55">Start time</span>
                <input value={r.time} list={listId} onChange={(e) => update(i, { time: e.target.value })} placeholder="e.g. 7:00 PM" className="mt-1 w-full rounded-xl bg-night border border-white/20 px-3 py-3" />
              </label>
            </div>
          </li>
        );
      })}
    </ol>
  );
}

export default function ScheduleBuilder({ leagueId, playDays, teams, fields, existing, paths }: { leagueId: number; playDays: PlayDay[]; teams: Team[]; fields: string[]; existing: Existing[]; paths: string[] }) {
  const days = useMemo(() => (playDays.length ? playDays : [{ day: "Tuesday", times: ["7:00 PM", "8:15 PM"] }]), [playDays]);
  const dows = useMemo(() => new Set(days.map((d) => WEEK.indexOf(d.day)).filter((n) => n >= 0)), [days]);
  const timesFor = (d: string) => days.find((x) => x.day === WEEK[toDate(d).getUTCDay()])?.times ?? [];
  const [date, setDate] = useState(() => upcoming(dows));
  const [rows, setRows] = useState<Row[]>(() => [blank(timesFor(upcoming(dows)))]);
  const dayName = WEEK[toDate(date).getUTCDay()];
  const listing = days.map((d) => `${d.day}s${d.times.length ? ` at ${d.times.join(", ")}` : ""}`).join(" and ");
  const listId = `times-${leagueId}`;
  const [msg, setMsg] = useState<{ kind: "error" | "notice"; text: string } | null>(null);
  const [pending, start] = useTransition();
  const router = useRouter();
  const name = (id: number) => teams.find((t) => t.id === id)?.name ?? "Team";
  const onDate = useMemo(() => existing.filter((g) => g.game_date === date), [existing, date]);

  const go = (d: string) => { setDate(d); setRows([blank(timesFor(d))]); setMsg(null); };
  const move = (n: 1 | -1) => go(step(date, n, dows));

  const save = () => start(async () => {
    const games: NewGame[] = rows.filter((r) => r.away && r.home).map((r) => ({ away: r.away, home: r.home, field: r.field, time: r.time }));
    const r = await addScheduleDay(leagueId, date, games, paths);
    if ("error" in r && r.error) { setMsg({ kind: "error", text: r.error }); return; }
    const next = step(date, 1, dows);
    go(next);
    setMsg({ kind: "notice", text: `Saved ${r.count} game${r.count === 1 ? "" : "s"} for ${nice(date)}. Now on the next game day, ${nice(next)}.` });
    router.refresh();
  });

  const remove = (id: number) => start(async () => { await deleteScheduledGame(id, paths); router.refresh(); });
  const ready = rows.some((r) => r.away && r.home);

  return (
    <section className="mt-8 rounded-3xl glass border border-white/15 p-5 sm:p-6" aria-labelledby="schedule-h">
      <h2 id="schedule-h" className="font-display font-extrabold text-3xl">Build the schedule</h2>
      <p className="mt-1 text-white/60">This league plays {listing}. The date starts on the next game day and the start times fill in for you, one time slot per game. Save the day and it jumps to the next game day so you can keep going.</p>
      <datalist id={listId}>{timesFor(date).map((t) => <option key={t} value={t} />)}</datalist>

      <div className="mt-5 flex flex-wrap items-end gap-3">
        <button type="button" onClick={() => move(-1)} className="rounded-xl border border-white/20 px-4 py-3 font-semibold hover:bg-white/10" aria-label="Previous game day">‹ Back</button>
        <label className="block">
          <span className="block text-xs font-bold uppercase tracking-wider text-white/55">Game date</span>
          <input type="date" value={date} onChange={(e) => { if (e.target.value) go(e.target.value); }} className="mt-1 rounded-xl bg-night border border-white/20 px-3 py-3 font-semibold" />
        </label>
        <button type="button" onClick={() => move(1)} className="rounded-xl border border-white/20 px-4 py-3 font-semibold hover:bg-white/10" aria-label="Next game day">Next ›</button>
      </div>
      <p className="mt-2 text-lg font-bold text-gold">{nice(date)}</p>

      {onDate.length > 0 && (
        <div className="mt-4 rounded-2xl border border-white/15 p-4">
          <h3 className="text-sm font-bold uppercase tracking-wider text-white/50">Already on this date</h3>
          <ul className="mt-2 space-y-1.5">
            {onDate.map((g) => (
              <li key={g.id} className="flex items-center justify-between gap-3">
                <span><span className="font-semibold">{name(g.away_team_id)} at {name(g.home_team_id)}</span>{g.field && <span className="text-white/55"> · {g.field}</span>}{g.game_time && <span className="text-white/55"> · {g.game_time}</span>}</span>
                {g.status === "scheduled" && <button type="button" disabled={pending} onClick={() => remove(g.id)} className="text-sm text-white/60 underline hover:text-white">Remove</button>}
              </li>
            ))}
          </ul>
        </div>
      )}

      <Matchups rows={rows} setRows={setRows} teams={teams} fields={fields} times={timesFor(date)} listId={listId} />

      <button type="button" onClick={() => setRows([...rows, blank(timesFor(date), true)])}
        className="mt-4 w-full rounded-2xl border border-dashed border-gold/60 px-4 py-3 font-bold text-gold hover:bg-gold/10">+ Add an extra game</button>
      <p className="mt-1 text-sm text-white/50">A game where every team can be picked again, for a team playing twice that night.</p>

      {msg && <p role={msg.kind === "error" ? "alert" : "status"} className={`mt-5 rounded-2xl px-5 py-3 font-semibold border ${msg.kind === "error" ? "bg-cardinal/20 border-cardinal" : "bg-white/10 border-white/20"}`}>{msg.text}</p>}

      <button type="button" onClick={save} disabled={!ready || pending}
        className="mt-5 w-full sm:w-auto rounded-xl bg-gold text-white font-bold px-6 py-4 text-lg hover:brightness-110 disabled:opacity-40">
        {pending ? "Saving..." : `Save ${dayName} and go to the next game day`}
      </button>
    </section>
  );
}
