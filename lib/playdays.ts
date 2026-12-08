/** Game days a league plays on, each with its usual start times ("9:15 AM"). */
export type PlayDay = { day: string; times: string[] };

export const WEEK = ["Sunday", "Monday", "Tuesday", "Wednesday", "Thursday", "Friday", "Saturday"];
const SHORT: Record<string, string> = { Sunday: "Sun", Monday: "Mon", Tuesday: "Tue", Wednesday: "Wed", Thursday: "Thu", Friday: "Fri", Saturday: "Sat" };

/** "9:15 AM" -> "09:15" for a time input. */
export function to24(t: string) {
  const m = /^(\d{1,2}):(\d{2})\s*([AP]M)$/i.exec(t.trim());
  if (!m) return "";
  let h = Number(m[1]) % 12;
  if (m[3].toUpperCase() === "PM") h += 12;
  return `${String(h).padStart(2, "0")}:${m[2]}`;
}

/** "18:30" -> "6:30 PM". */
export function to12(t: string) {
  const m = /^(\d{1,2}):(\d{2})$/.exec(t.trim());
  if (!m) return "";
  const h = Number(m[1]);
  return `${h % 12 || 12}:${m[2]} ${h >= 12 ? "PM" : "AM"}`;
}

/** Cleans whatever came in (form JSON or the database) into a sorted, de-duplicated list. */
export function readPlayDays(v: unknown, fallbackDay?: string | null): PlayDay[] {
  let raw: unknown = v;
  if (typeof v === "string") { try { raw = JSON.parse(v); } catch { raw = []; } }
  const list = Array.isArray(raw) ? raw : [];
  const out = new Map<string, PlayDay>();
  for (const x of list) {
    const day = WEEK.find((d) => d.toLowerCase() === String((x as PlayDay)?.day ?? "").toLowerCase());
    if (!day) continue;
    const times = [...new Set(((x as PlayDay).times ?? []).map(String).filter((t) => to24(t)))].slice(0, 6)
      .sort((a, b) => to24(a).localeCompare(to24(b)));
    out.set(day, { day, times });
  }
  if (!out.size && fallbackDay) {
    const day = WEEK.find((d) => d.toLowerCase() === fallbackDay.toLowerCase());
    if (day) out.set(day, { day, times: [] });
  }
  return WEEK.filter((d) => out.has(d)).map((d) => out.get(d)!);
}

/** "Tue & Thu", "Sundays", "Mon, Wed & Fri" for players. */
export function playDaysLabel(days: PlayDay[]) {
  if (!days.length) return "";
  if (days.length === 1) return `${days[0].day}s`;
  const s = days.map((d) => SHORT[d.day]);
  return `${s.slice(0, -1).join(", ")} & ${s[s.length - 1]}`;
}
