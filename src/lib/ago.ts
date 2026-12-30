const STEPS = [
  [60, "second"],
  [60, "minute"],
  [24, "hour"],
  [7, "day"],
] as const;
const words = new Intl.RelativeTimeFormat("en", { style: "short", numeric: "auto" });

/** "now", "5 min. ago", "yesterday". After a week, the date. */
export function ago(when: string, now = Date.now()): string {
  let n = Math.max(0, now - Date.parse(when)) / 1000;
  for (const [size, unit] of STEPS) {
    if (n < size) return unit === "second" ? "now" : words.format(-Math.floor(n), unit);
    n /= size;
  }
  return new Date(when).toLocaleDateString("en-GB", { day: "numeric", month: "short", year: "numeric" });
}
