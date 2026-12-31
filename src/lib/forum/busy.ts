import { prisma } from "@/lib/prisma";
import { RETIRED } from "@/lib/forum-boards";
import { publicTeams } from "@/lib/partner-list";
import { isRestricted, parseAudience, type Viewer } from "@/lib/world/audience";
import { canReadThread } from "@/lib/world/forum-access";
import { isUnderNews } from "./about";
import { confirmedTeams, officialAmong, updateView } from "./official";
import { reactionsOn } from "./reactions";
import { projectThreads, quietUpdates, staysListed, viewThreads, withBoard, type Place, type Row } from "./stream";
import type { StreamItem, StreamPage } from "./types";

const DAY = 86_400_000;
const LATELY = 14;
const LOOK_AT = 200;

/** A reply says more than an emoji, and today says more than last week. */
export const heat = (said: number, reacted: number, days: number) => (said * 2 + reacted) / (1 + Math.max(0, days) / 3);

/**
 * What moved in the last two weeks: how much was said and reacted in each conversation, and on news nobody has
 * talked about yet. Posts for a smaller audience are never counted, so a busy private corner does not show.
 */
async function lately(viewer: Viewer) {
  const since = new Date(Date.now() - LATELY * DAY);
  const rows: Row[] = (
    await prisma.thread.findMany({
      where: { NOT: { deleted: true }, bumpedAt: { gte: since }, board: { name: { notIn: Array.from(RETIRED) } } },
      orderBy: { bumpedAt: "desc" },
      take: LOOK_AT,
      include: withBoard,
    })
  ).filter((t) => canReadThread(t, t.board.audience, viewer).allowed);
  const posts = (
    await prisma.post.findMany({
      where: { threadId: { in: rows.map((t) => t.id) }, createdAt: { gte: since } },
      select: { id: true, threadId: true, audience: true, removed: true },
    })
  ).filter((p) => !p.removed && !isRestricted(parseAudience(p.audience)));
  const threadOf = new Map(posts.map((p) => [p.id, p.threadId]));
  const byAbout = new Map(rows.flatMap((t) => (t.about && isUnderNews(t.about) ? [[t.about, t.id] as const] : [])));
  const reactions = await prisma.reaction.findMany({
    where: { createdAt: { gte: since }, OR: [{ target: { in: Array.from(threadOf.keys()) } }, ...["news:", "trip:", "story:"].map((kind) => ({ target: { startsWith: kind } }))] },
    select: { target: true },
  });

  const said = new Map<string, number>();
  const reacted = new Map<string, number>();
  const add = (map: Map<string, number>, key: string) => map.set(key, (map.get(key) ?? 0) + 1);
  for (const p of posts) add(said, p.threadId);
  for (const { target } of reactions) add(reacted, threadOf.get(target) ?? byAbout.get(target) ?? target);
  return { rows, said, reacted };
}

/** The busiest conversations first. In Stories the newest news fills the rest, so a quiet week still shows something. */
export async function busyPage({ viewer, board, teams, place, building = false, limit = 20 }: { viewer: Viewer; board?: string | null; teams?: string[] | null; place?: Place | null; building?: boolean; limit?: number }): Promise<StreamPage> {
  const now = Date.now();
  const [{ rows, said, reacted }, quiet] = await Promise.all([lately(viewer), place === "people" || building ? [] : quietUpdates({ board, teams }, null)]);
  const official = place === "official" ? await officialAmong(rows) : null;
  const projects = building ? await projectThreads() : null;
  const fits = (t: Row) =>
    (!board || t.board.name === board) &&
    (!teams || teams.includes(t.about?.split(":")[1] ?? "")) &&
    (!projects || t.kind === "build" || projects.includes(t.id)) &&
    (official ? official.has(t.id) : !place || isUnderNews(t.about) === (place === "news"));
  const top = [
    ...rows.filter(fits).map((row) => ({ row, heat: heat(said.get(row.id) ?? 0, reacted.get(row.id) ?? 0, (now - row.bumpedAt.getTime()) / DAY) })),
    ...quiet.map((update) => ({ update, heat: heat(0, reacted.get(update.subject.key) ?? 0, 0) })),
  ]
    .filter((x) => "update" in x || x.heat > 0)
    .sort((a, b) => b.heat - a.heat)
    .slice(0, limit);

  const shown = top.flatMap((x) => ("row" in x ? [x.row] : []));
  const [views, reactions, confirmed] = await Promise.all([
    viewThreads(shown, viewer),
    reactionsOn(top.flatMap((x) => ("update" in x ? [x.update.subject.key] : [])), viewer.address),
    confirmedTeams(),
  ]);
  const listed = await staysListed(shown, views, viewer, building || place === "experts" || place === "official");
  const items = top.flatMap((x): StreamItem[] => {
    if ("update" in x) {
      const { subject, at } = x.update;
      return [updateView(subject, at, reactions.get(subject.key) ?? [], viewer, confirmed)];
    }
    return listed.has(x.row.id) ? [views.get(x.row.id)!] : [];
  });
  return { items, next: null };
}

export interface TeamTalk { said: number; reacted: number }

/** How much was said about each team lately, in conversations everyone may read. Totals only. */
export async function talkPerTeam(): Promise<Record<string, TeamTalk>> {
  const { rows, said, reacted } = await lately({ publicTeams: await publicTeams() });
  const teams: Record<string, TeamTalk> = {};
  const add = (about: string | null, more: TeamTalk) => {
    const team = about?.split(":")[1];
    if (!team) return;
    const had = teams[team] ?? { said: 0, reacted: 0 };
    teams[team] = { said: had.said + more.said, reacted: had.reacted + more.reacted };
  };
  const counted = new Set(rows.map((t) => t.id));
  for (const t of rows) add(t.about, { said: said.get(t.id) ?? 0, reacted: reacted.get(t.id) ?? 0 });
  reacted.forEach((n, key) => !counted.has(key) && add(key, { said: 0, reacted: n }));
  return teams;
}
