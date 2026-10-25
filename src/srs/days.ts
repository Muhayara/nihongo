/** Local calendar day as YYYY-MM-DD. */
export const dayKey = (d = new Date()) =>
  `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, "0")}-${String(d.getDate()).padStart(2, "0")}`;

/** The streak as it stands now: it only counts if you studied today or yesterday. */
export function liveStreak(s: { current: number; last: string | null }, now = new Date()) {
  const yesterday = dayKey(new Date(now.getTime() - 86_400_000));
  return s.last === dayKey(now) || s.last === yesterday ? s.current : 0;
}
