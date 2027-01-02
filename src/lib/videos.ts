import type { EventView } from "./forum/types";
import { hostsOf, streamFrom } from "./live";
import { mediaIn } from "./post-media";
import list from "./videos.json";

/** What a shared video is about. Each is a topic in Community, except the first: people's own films from up north. */
const CHANNELS: Record<string, string> = { arctic: "Arctic life", wildlife: "Wildlife", oceans: "Oceans", forests: "Forests", energy: "Energy", air: "Air" };
const REST = "gen";
export const channelTitle = (id: string) => CHANNELS[id] ?? "Community";
/** Where a video shared on this board plays. */
export const channelOf = (board: string) => (board in CHANNELS ? board : REST);

/** One thing to watch on the Events page: a video, or a live event. */
export interface Watch {
  /** The conversation's id for a shared video, "pick-" and the video's own id for one Telescope picked, or the event's id. */
  id: string;
  channel: string;
  url: string | null;
  title: string;
  /** Who made it, as its site says, or who is on. */
  by: string | null;
  /** The conversation it was shared in. */
  threadId: string | null;
  replies: number;
  /** When somebody shared it. */
  at: string | null;
  event?: EventView;
}

export const watchEvent = (e: EventView): Watch => ({ id: e.id, channel: "live", url: e.streamUrl, title: e.title, by: hostsOf(e), threadId: e.threadId, replies: 0, at: null, event: e });

export const PICKS: Watch[] = list.picks.map(({ id, channel, title }) => ({ id: `pick-${id}`, channel, title, url: `https://www.youtube.com/watch?v=${id}`, by: null, threadId: null, replies: 0, at: null }));

/** Which video a link is, on the two sites that give a still picture. */
export function videoKey(link: string | null | undefined): { site: "youtube" | "vimeo"; id: string } | null {
  const embed = streamFrom(link)?.embed ?? "";
  const youtube = embed.match(/^https:\/\/www\.youtube-nocookie\.com\/embed\/([\w-]{11})$/);
  if (youtube) return { site: "youtube", id: youtube[1] };
  const vimeo = embed.match(/^https:\/\/player\.vimeo\.com\/video\/(\d+)$/);
  return vimeo ? { site: "vimeo", id: vimeo[1] } : null;
}

/** Its still picture, sent through Telescope, so a visitor's browser asks the other site for nothing until they press play. */
export function pictureOf(link: string | null | undefined): string | null {
  const key = videoKey(link);
  return key && `/api/videos/picture/${key.site}/${key.id}`;
}

/** The same for one video, however its link was written. */
export const keyOf = (v: Watch) => pictureOf(v.url) ?? v.url ?? v.id;

/** The video in somebody's words, if there is one, and what they wrote beside it. A post on X or LinkedIn has a card instead. */
export function videoIn(comment: string): { url: string; words: string } | null {
  const { media, text } = mediaIn(comment);
  if (!media || media.site) return null;
  const words = text.replace(media.url, "").trim().split("\n")[0].trim();
  return { url: media.url, words: words.length > 90 ? `${words.slice(0, 89).trimEnd()}…` : words };
}
