import { unstable_cache } from "next/cache";
import type { Prisma } from "@prisma/client";
import { FORUM_BOARDS, RETIRED } from "@/lib/forum-boards";
import { prisma } from "@/lib/prisma";
import { videoIn } from "@/lib/live";
import { pictureOf, videoKey, wordsBeside, type VideoView } from "@/lib/videos";
import list from "@/lib/videos.json";
import type { Viewer } from "@/lib/world/audience";
import { canReadThread } from "@/lib/world/forum-access";
import { viewThreads, withBoard } from "./stream";

const SITES = ["youtube.com/", "youtu.be/", "vimeo.com/", "twitch.tv/"];
const LOOK_AT = 80;
const SHOW = 36;
const DAY = 86_400;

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
    if ([401, 403, 404].includes(res.status)) return { ...NOTHING, gone: true };
    if (!res.ok) throw new Error(`${site} said ${res.status}`);
    const said = await res.json();
    const text = (v: unknown) => (typeof v === "string" && v.trim() ? v.trim().slice(0, 200) : null);
    const still = text(said.thumbnail_url);
    return { title: text(said.title), by: text(said.author_name), picture: site === "vimeo" && still && PICTURES.test(still) ? still : null, gone: false };
  },
  ["video-facts"],
  { revalidate: DAY }
);

export async function factsOf(link: string): Promise<Facts> {
  const key = videoKey(link);
  return key ? ask(key.site, key.id).catch(() => NOTHING) : NOTHING;
}

/** Where the still picture really is. Built here from the id, never from what a browser sends. */
export async function stillOf(site: string, id: string): Promise<string | null> {
  if (site === "youtube" && /^[\w-]{11}$/.test(id)) return `https://i.ytimg.com/vi/${id}/hqdefault.jpg`;
  if (site === "vimeo" && /^\d{1,12}$/.test(id)) return (await factsOf(`https://vimeo.com/${id}`)).picture;
  return null;
}

/**
 * Videos people shared in Community, newest first, then Telescope's own picks. A shared video is an ordinary
 * post, so who may read it, and whether its author is named, is decided where it is for every other post.
 */
export async function listVideos(viewer: Viewer): Promise<VideoView[]> {
  const where: Prisma.ThreadWhereInput = {
    NOT: { deleted: true },
    board: { name: { notIn: Array.from(RETIRED) } },
    posts: { some: { OR: SITES.map((site) => ({ comment: { contains: site } })) } },
  };
  const rows = await prisma.thread.findMany({ where, orderBy: { createdAt: "desc" }, take: LOOK_AT, include: withBoard });
  const open = rows.filter((t) => canReadThread(t, t.board.audience, viewer).allowed);
  const threads = await viewThreads(open, viewer);
  const shared = open.flatMap((row) => {
    const t = threads.get(row.id)!;
    const url = t.first && videoIn(t.first.comment);
    // An event has its own place on the calendar.
    return url && !t.event ? [{ url, title: t.subject || wordsBeside(t.first!.comment), id: t.id, board: t.board, threadId: t.id, replies: t.posts - 1 }] : [];
  });
  const picks = list.picks.map((p) => {
    const { name, title } = FORUM_BOARDS.find((b) => b.name === p.board)!;
    return { url: `https://www.youtube.com/watch?v=${p.id}`, title: p.title, id: `pick-${p.id}`, board: { name, title }, threadId: null, replies: 0 };
  });
  const seen = new Set<string>();
  const once = [...shared, ...picks].filter((v) => {
    const key = pictureOf(v.url) ?? v.url;
    return !seen.has(key) && seen.add(key);
  });
  const videos = await Promise.all(
    once.slice(0, SHOW).map(async ({ title, ...v }) => {
      const facts = await factsOf(v.url);
      return { ...v, gone: facts.gone, by: facts.by, title: facts.title ?? (title || "A video") };
    })
  );
  return videos.flatMap(({ gone, ...v }) => (gone ? [] : [v]));
}
