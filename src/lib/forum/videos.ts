import { unstable_cache } from "next/cache";
import type { Prisma } from "@prisma/client";
import { RETIRED } from "@/lib/forum-boards";
import { prisma } from "@/lib/prisma";
import { channelOf, keyOf, PICKS, videoIn, videoKey, type Watch } from "@/lib/videos";
import { canReadThread } from "@/lib/world/forum-access";
import { viewThreads, withBoard } from "./stream";

const SITES = ["youtube.com/", "youtu.be/", "vimeo.com/", "twitch.tv/"];
const LOOK_AT = 80;
const SHOW = 24;
const DAY = 86_400;
const REST = 10 * 60_000;

interface Facts { title: string | null; by: string | null; picture: string | null; gone: boolean }
const NOTHING: Facts = { title: null, by: null, picture: null, gone: false };
const PICTURES = /^https:\/\/i\.vimeocdn\.com\//;

/** What the video's own site says about it. No answer is not kept, so it is asked again next time. */
const ask = unstable_cache(
  async (site: "youtube" | "vimeo", id: string): Promise<Facts> => {
    const page = site === "youtube" ? `https://www.youtube.com/watch?v=${id}` : `https://vimeo.com/${id}`;
    const at = site === "youtube" ? "https://www.youtube.com/oembed" : "https://vimeo.com/api/oembed.json";
    const res = await fetch(`${at}?format=json&url=${encodeURIComponent(page)}`, { signal: AbortSignal.timeout(2500) });
    // Taken down, private, or not allowed to play on other sites.
    if ([400, 401, 403, 404].includes(res.status)) return { ...NOTHING, gone: true };
    if (!res.ok) throw new Error(`${site} said ${res.status}`);
    const said = await res.json();
    const text = (v: unknown) => (typeof v === "string" && v.trim() ? v.trim().slice(0, 200) : null);
    const still = text(said.thumbnail_url);
    return { title: text(said.title), by: text(said.author_name), picture: site === "vimeo" && still && PICTURES.test(still) ? still : null, gone: false };
  },
  ["video-facts"],
  { revalidate: DAY }
);

/** A site that does not answer is left alone for a while, or every visitor would wait for it. */
const resting: Record<string, number> = {};

export async function factsOf(link: string): Promise<Facts> {
  const key = videoKey(link);
  if (!key || (resting[key.site] ?? 0) > Date.now()) return NOTHING;
  return ask(key.site, key.id).catch(() => {
    resting[key.site] = Date.now() + REST;
    return NOTHING;
  });
}

/** Where the still picture really is. Built here from the id, never from what a browser sends. */
export async function stillOf(site: string, id: string): Promise<string | null> {
  if (site === "youtube" && /^[\w-]{11}$/.test(id)) return `https://i.ytimg.com/vi/${id}/hqdefault.jpg`;
  if (site === "vimeo" && /^\d{1,12}$/.test(id)) return (await factsOf(`https://vimeo.com/${id}`)).picture;
  return null;
}

/**
 * Videos people shared in Community, newest first, then Telescope's own picks. A shared video is an ordinary post, so
 * who may read it, and whether its author is named, is decided where it is for every other post. Only what everybody
 * may read is here, because the guide is the same for everyone.
 */
export async function listVideos(): Promise<Watch[]> {
  const where: Prisma.ThreadWhereInput = {
    NOT: { deleted: true },
    board: { name: { notIn: Array.from(RETIRED) } },
    posts: { some: { OR: SITES.map((site) => ({ comment: { contains: site } })) } },
  };
  const rows = await prisma.thread.findMany({ where, orderBy: { createdAt: "desc" }, take: LOOK_AT, include: withBoard });
  const open = rows.filter((t) => canReadThread(t, t.board.audience, {}).allowed);
  const threads = await viewThreads(open, {});
  const shared = open.flatMap((row): Watch[] => {
    const t = threads.get(row.id)!;
    const video = t.first && videoIn(t.first.comment);
    // An event has its own place on the calendar.
    if (!video || t.event) return [];
    return [{ id: t.id, channel: channelOf(t.board.name), url: video.url, title: t.subject || video.words, by: null, threadId: t.id, replies: t.posts - 1, at: row.createdAt.toISOString() }];
  });
  // A pick keeps its channel and its calm title, also when somebody shares it again and it gets a conversation.
  const chosen = new Map(PICKS.map((p) => [keyOf(p), p]));
  const seen = new Set<string>();
  const once = [...shared.slice(0, SHOW).map((v) => ({ ...v, channel: chosen.get(keyOf(v))?.channel ?? v.channel })), ...PICKS].filter((v) => !seen.has(keyOf(v)) && seen.add(keyOf(v)));
  const videos = await Promise.all(
    once.map(async (v) => {
      const facts = await factsOf(v.url!);
      return { ...v, gone: facts.gone, by: facts.by, title: chosen.get(keyOf(v))?.title ?? facts.title ?? (v.title || "A video") };
    })
  );
  return videos.flatMap(({ gone, ...v }) => (gone ? [] : [v]));
}
