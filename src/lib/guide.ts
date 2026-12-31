import type { EventView } from "./forum/types";
import { hostsOf } from "./live";
import { channelOrder, channelTitle, type Watch } from "./videos";

/** How long a video has its channel. Its site does not say how long it is, so each gets the same. */
export const SLOT = 30 * 60_000;
const AHEAD = 14 * SLOT;
const LIVE = "live";
const slotOf = (at: number) => Math.floor(at / SLOT);

/** Something in the guide, from one time to another. */
export interface Show { watch: Watch; from: number; to: number }
export interface Channel { id: string; title: string; lines: Show[][] }

export const watchEvent = (e: EventView): Watch => ({ id: e.id, channel: LIVE, url: e.streamUrl, title: e.title, by: hostsOf(e), threadId: e.threadId, replies: 0, at: null, event: e });

/** From the half hour we are in to seven hours ahead, and on to the end of the last live event today. */
export function spanOf(events: EventView[], now = Date.now()): { from: number; to: number } {
  const from = slotOf(now) * SLOT;
  const midnight = new Date(now).setHours(24, 0, 0, 0);
  return { from, to: Math.max(from + AHEAD, ...events.filter((e) => Date.parse(e.startsAt) < midnight).map((e) => Date.parse(e.endsAt))) };
}

/**
 * Every channel plays its videos in turn, worked out from the clock alone, so everybody sees the same thing at the
 * same time. Live events have the top channel to themselves.
 */
export function guide(videos: Watch[], events: EventView[], { from, to }: { from: number; to: number }): Channel[] {
  const live = events.map((e) => ({ watch: watchEvent(e), from: Math.max(from, Date.parse(e.startsAt)), to: Math.min(to, Date.parse(e.endsAt)) })).filter((s) => s.from < s.to);
  const ids = Array.from(new Set(videos.map((v) => v.channel))).sort((a, b) => channelOrder(a) - channelOrder(b));
  return [
    ...(live.length ? [{ id: LIVE, title: "Live", lines: lines(live) }] : []),
    ...ids.map((id) => ({ id, title: channelTitle(id), lines: [inTurn(videos.filter((v) => v.channel === id), from, to)] })),
  ];
}

/** Starts with the first video in the half hour it was shared, so a new one is on at once. */
function inTurn(videos: Watch[], from: number, to: number): Show[] {
  const first = slotOf(Date.parse(videos[0].at ?? "1970-01-01"));
  const shows: Show[] = [];
  for (let slot = slotOf(from); slot * SLOT < to; slot++) {
    const watch = videos[(((slot - first) % videos.length) + videos.length) % videos.length];
    const last = shows[shows.length - 1];
    // A channel with one video has it on all day.
    if (last?.watch === watch) last.to = (slot + 1) * SLOT;
    else shows.push({ watch, from: slot * SLOT, to: (slot + 1) * SLOT });
  }
  return shows;
}

/** Two live events can run at once, so each goes on the first line where it covers no other. */
function lines(shows: Show[]): Show[][] {
  const out: Show[][] = [];
  for (const show of [...shows].sort((a, b) => a.from - b.from)) {
    const free = out.find((line) => line[line.length - 1].to <= show.from);
    if (free) free.push(show);
    else out.push([show]);
  }
  return out;
}

/** What the screen shows before anybody picks: a live event, from half an hour before it starts, or another channel every half hour. */
export function onNow(channels: Channel[], now = Date.now()): Watch | undefined {
  const shows = channels.flatMap((c) => c.lines.flat()).filter((s) => now < s.to);
  const live = shows.filter((s) => s.watch.event && s.from - SLOT <= now).sort((a, b) => a.from - b.from)[0];
  const on = shows.filter((s) => s.from <= now);
  return (live ?? on[slotOf(now) % on.length])?.watch;
}
