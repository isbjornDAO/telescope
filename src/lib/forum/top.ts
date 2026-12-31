import type { StreamItem } from "./types";

const HOUR = 3_600_000;
/** A post this new stands near the top, so whoever wrote it sees it there. */
const JUST_NOW = 0.25;

/** How much is going on in it, less with every hour. A reply says more than an emoji. Without its first post it never leads. */
export function heat(item: StreamItem, now = Date.now()): number {
  const thread = item.type === "thread" ? item : null;
  if (thread?.gone) return 0;
  const said = Math.max(0, (thread?.posts ?? 1) - 1);
  const reacted = [...item.reactions, ...(thread?.first?.reactions ?? [])].reduce((sum, r) => sum + r.count, 0);
  const hours = Math.max(0, (now - Date.parse(item.at)) / HOUR);
  return (1 + said * 2 + reacted + (thread && hours < JUST_NOW ? 50 : 0)) / Math.pow(hours + 2, 1.2);
}

/** One page of the stream with the busiest first. The pages stay the same, so nothing shows twice or goes missing. */
export const topFirst = (items: StreamItem[], now = Date.now()): StreamItem[] =>
  items.map((item) => ({ item, heat: heat(item, now) })).sort((a, b) => b.heat - a.heat).map(({ item }) => item);
