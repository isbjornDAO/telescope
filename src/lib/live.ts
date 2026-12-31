import type { LiveEvent } from "@prisma/client";
import type { EventView } from "./forum/types";
import { findStory } from "./stories";
import type { Happening } from "./happenings";

export const eventView = (e: LiveEvent): EventView => ({
  id: e.id,
  title: e.title,
  text: e.text,
  startsAt: e.startsAt.toISOString(),
  endsAt: e.endsAt.toISOString(),
  guest: e.guest,
  team: e.team,
  streamUrl: e.streamUrl,
  threadId: e.threadId,
});

/**
 * Where a stream plays. `embed` goes in a frame on the page. X gives no player for Spaces and broadcasts, so those only
 * get a link. A `post` is somebody's post in its own site's frame: there is nothing to press play on, and it is never
 * a video for the guide.
 */
export interface Stream { site: string; url: string; embed: string | null; post?: true }

const ID = /^[\w-]{1,64}$/;

/**
 * The name LinkedIn knows a post by, such as "activity:7158813794578624512". A post goes by two addresses,
 * /posts/<who>_<words>-activity-<number>-<letters> and /feed/update/urn:li:activity:<number>. Profiles, companies
 * and articles have no such name, so they never get a frame.
 */
function linkedInPost(parts: string[]): string | null {
  let last = parts[parts.length - 1] ?? "";
  try {
    last = decodeURIComponent(last);
  } catch {
    return null;
  }
  const found =
    parts[0] === "posts" && parts.length === 2
      ? /(?:^|[-_])(activity|share|ugcPost)-(\d{10,20})(?:-[\w-]{1,8})?$/.exec(last)
      : parts.slice(-3, -1).join("/") === "feed/update"
        ? /^urn:li:(activity|share|ugcPost):(\d{10,20})$/.exec(last)
        : null;
  return found && `${found[1]}:${found[2]}`;
}

/** Reads a link someone pasted. Only these sites are ever put in a frame; anything else is not a stream. */
export function streamFrom(link: string | null | undefined, host = "localhost"): Stream | null {
  let url: URL;
  try {
    url = new URL(link ?? "");
  } catch {
    return null;
  }
  if (url.protocol !== "https:") return null;
  const site = url.hostname.replace(/^(www|m|mobile)\./, "");
  const parts = url.pathname.split("/").filter(Boolean);
  const [one = "", two = "", three = ""] = parts;
  const stream = (name: string, embed: string | null, post?: true): Stream => ({ site: name, url: url.href, embed, ...(post && embed ? { post } : {}) });

  if (site === "youtu.be") return ID.test(one) ? stream("YouTube", `https://www.youtube-nocookie.com/embed/${one}`) : null;
  if (site === "youtube.com" || site === "youtube-nocookie.com") {
    const id = one === "watch" ? url.searchParams.get("v") ?? "" : ["live", "embed", "shorts"].includes(one) ? two : "";
    if (one === "channel" && ID.test(two)) return stream("YouTube", `https://www.youtube-nocookie.com/embed/live_stream?channel=${two}`);
    return ID.test(id) ? stream("YouTube", `https://www.youtube-nocookie.com/embed/${id}`) : stream("YouTube", null);
  }
  if (site === "twitch.tv") {
    const parent = `parent=${encodeURIComponent(host)}`;
    if (one === "videos" && /^\d+$/.test(two)) return stream("Twitch", `https://player.twitch.tv/?video=${two}&${parent}&autoplay=false`);
    return ID.test(one) ? stream("Twitch", `https://player.twitch.tv/?channel=${one}&${parent}&autoplay=false`) : null;
  }
  if (site === "vimeo.com") {
    if (one === "event" && /^\d+$/.test(two)) return stream("Vimeo", `https://vimeo.com/event/${two}/embed`);
    return /^\d+$/.test(one) ? stream("Vimeo", `https://player.vimeo.com/video/${one}`) : stream("Vimeo", null);
  }
  if (site === "x.com" || site === "twitter.com") {
    const post = two === "status" && /^\d+$/.test(three);
    return stream("X", post ? `https://platform.twitter.com/embed/Tweet.html?id=${three}&dnt=true` : null, true);
  }
  if (site === "linkedin.com" || site.endsWith(".linkedin.com")) {
    const post = linkedInPost(parts);
    return post ? stream("LinkedIn", `https://www.linkedin.com/embed/feed/update/urn:li:${post}`, true) : null;
  }
  return null;
}

/** An event stays on the calendar for two months after it ends, for anyone who missed it. */
export const EVENT_KEPT = 60 * 86_400_000;

export type Phase = "soon" | "live" | "over";

export const phaseOf = (e: Pick<EventView, "startsAt" | "endsAt">, now = Date.now()): Phase =>
  now < Date.parse(e.startsAt) ? "soon" : now <= Date.parse(e.endsAt) ? "live" : "over";

/** The one on now, or the next one within a day. */
export function onStage(events: EventView[], now = Date.now()): EventView | undefined {
  const open = events.filter((e) => phaseOf(e, now) !== "over").sort((a, b) => a.startsAt.localeCompare(b.startsAt));
  return open.find((e) => phaseOf(e, now) === "live") ?? open.find((e) => Date.parse(e.startsAt) - now < 86_400_000);
}

/** "2 days", "3 hours", "12 minutes": in the largest unit there are two of, to the nearest one. */
export function until(at: string, now = Date.now()): string {
  const minutes = Math.max(1, Math.ceil((Date.parse(at) - now) / 60_000));
  const [n, unit] = minutes >= 2880 ? [Math.round(minutes / 1440), "day"] : minutes >= 120 ? [Math.round(minutes / 60), "hour"] : [minutes, "minute"];
  return `${n} ${unit}${n === 1 ? "" : "s"}`;
}

/** Who is on, and the team behind it. */
export const hostsOf = (e: EventView) => [e.guest, findStory(e.team ?? "")?.by].filter(Boolean).join(", ") || "Telescope";

/** The same event on the calendar, beside trips and Discord events. */
export function fromLive(e: EventView, now = Date.now()): Happening {
  return {
    id: e.id,
    kind: "event",
    title: e.title,
    starts: e.startsAt,
    ends: e.endsAt,
    by: hostsOf(e),
    text: e.text,
    room: `/calendar?event=${e.id}`,
    stream: e.streamUrl,
    photo: e.team ?? undefined,
    onNow: phaseOf(e, now) === "live",
    over: phaseOf(e, now) === "over",
  };
}
