/** Full name as shown around the site: Mike "Big Mike" Russo, or Mike Russo with no nickname. */
export function fullName(first?: string | null, nickname?: string | null, last?: string | null) {
  const f = (first ?? "").trim(), n = (nickname ?? "").trim().replace(/^["']+|["']+$/g, ""), l = (last ?? "").trim();
  return [f, n && `"${n}"`, l].filter(Boolean).join(" ") || "Player";
}

/** Reads the three name boxes from a form, trimmed and capped. */
export function namesFrom(fd: FormData) {
  const v = (k: string) => String(fd.get(k) ?? "").trim().slice(0, 40) || null;
  return { first_name: v("first_name"), nickname: v("nickname"), last_name: v("last_name") };
}
