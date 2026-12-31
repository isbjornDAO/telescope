import { streamFrom } from "./live";
import { mediaIn } from "./post-media";

/** A video people can watch on the calendar: one somebody shared in Community, or one Telescope picked. */
export interface VideoView {
  /** The conversation's id, or "pick-" and the video's own id when nobody has talked about it yet. */
  id: string;
  url: string;
  title: string;
  /** The channel, as its site gives it. */
  by: string | null;
  board: { name: string; title: string };
  /** The conversation it was shared in. */
  threadId: string | null;
  replies: number;
}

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

/** The video in somebody's words, if there is one, and what they wrote beside it. A post on X or LinkedIn has a card instead. */
export function videoIn(comment: string): { url: string; words: string } | null {
  const { media, text } = mediaIn(comment);
  if (!media || media.site) return null;
  const words = text.replace(media.url, "").trim().split("\n")[0].trim();
  return { url: media.url, words: words.length > 90 ? `${words.slice(0, 89).trimEnd()}…` : words };
}
