import type { EventView } from "./forum/types";
import { hostsOf } from "./live";
import type { Watch } from "./videos";

/** How long before it starts a live event takes the screen. */
export const SLOT = 30 * 60_000;
const DAY = 86_400_000;
/** How far the films move on each day, so the row opens on different ones. */
const TURN = 5;

export const watchEvent = (e: EventView): Watch => ({ id: e.id, channel: "live", url: e.streamUrl, title: e.title, by: hostsOf(e), threadId: e.threadId, replies: 0, at: null, event: e });

/** The live event that has the screen: one that is on, or starts within half an hour. Of two, the one that started first. */
export function eventNow(events: EventView[], now = Date.now()): EventView | undefined {
  return events.filter((e) => Date.parse(e.startsAt) - SLOT <= now && now < Date.parse(e.endsAt)).sort((a, b) => Date.parse(a.startsAt) - Date.parse(b.startsAt))[0];
}

/**
 * The films in the order they are shown: what people shared, newest first, then Telescope's own picks, which start
 * from another one each day. Worked out from the date alone, so everybody sees the same row.
 */
export function films(videos: Watch[], now = Date.now()): Watch[] {
  const shared = videos.filter((v) => v.threadId);
  const picks = videos.filter((v) => !v.threadId);
  const first = picks.length ? (Math.floor(now / DAY) * TURN) % picks.length : 0;
  return [...shared, ...picks.slice(first), ...picks.slice(0, first)];
}
