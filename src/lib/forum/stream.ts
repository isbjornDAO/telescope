import type { Post, Prisma } from "@prisma/client";
import { prisma } from "@/lib/prisma";
import { RETIRED, boardTitle } from "@/lib/forum-boards";
import { eventView } from "@/lib/live";
import { publicTeams } from "@/lib/partner-list";
import { waitsForYes } from "@/lib/partners";
import type { Viewer } from "@/lib/world/audience";
import { WorldError } from "@/lib/world/errors";
import { canReadThread, readablePosts } from "@/lib/world/forum-access";
import { describeAudience, describeMissing, isRestricted, parseAudience } from "@/lib/world/audience";
import { ABOUT_NEWS, ORG_NEWS, aboutTeams, isShared, isUnderNews, storySubjects, subjectTime, teamUpdates, titleOf, type Subject } from "./about";
import { authorsOf } from "./authors";
import { linkedIn, linkedOf, subjectOf } from "./linked";
import { confirmedTeams, isOrgNews, isStory, officialAmong, startedBy, startedByVerified, updateView } from "./official";
import { reactionsOn } from "./reactions";
import type { Conversation, EventView, PostKind, PostView, StreamItem, StreamPage, ThreadView, WithheldView } from "./types";

export const withBoard = { board: { select: { name: true, title: true, audience: true } }, _count: { select: { posts: true } } } satisfies Prisma.ThreadInclude;
export type Row = Prisma.ThreadGetPayload<{ include: typeof withBoard }>;

const BATCH = 40;
const LATEST = 2;

/**
 * Threads this reader may open, most recently talked in first. It keeps reading past the ones they may
 * not, so a gap in the page never gives a private conversation away.
 */
async function threadsBefore(where: Prisma.ThreadWhereInput, before: Date | null, need: number, viewer: Viewer, keep: (t: Row) => boolean): Promise<Row[]> {
  const found: Row[] = [];
  let cut = before;
  while (found.length < need) {
    const rows: Row[] = await prisma.thread.findMany({
      where: { ...where, NOT: { deleted: true }, ...(cut && { bumpedAt: { lt: cut } }) },
      orderBy: { bumpedAt: "desc" },
      take: BATCH,
      include: withBoard,
    });
    found.push(...rows.filter((t) => keep(t) && canReadThread(t, t.board.audience, viewer).allowed));
    if (rows.length < BATCH) break;
    cut = rows[rows.length - 1].bumpedAt;
  }
  return found.slice(0, need);
}

/**
 * News nobody has talked about yet, from teams that are public. With `stories`, what Isbjorn wrote about the other
 * teams stands in for theirs. Items from one day are set a second apart, so a page never cuts between them.
 */
export async function quietUpdates({ stories, ...filter }: { board?: string | null; teams?: string[] | null; stories?: boolean }, before: Date | null) {
  const [linked, shown] = await Promise.all([linkedIn(filter), publicTeams()]);
  const updates = [
    ...[...teamUpdates({ ...filter, today: new Date().toISOString().slice(0, 10) }), ...linked].filter((s) => shown.includes(s.team.id)),
    ...(stories ? storySubjects(filter).filter((s) => !shown.includes(s.team.id)) : []),
  ].sort((a, b) => subjectTime(b) - subjectTime(a));
  const talkedAbout = await prisma.thread.findMany({
    where: { about: { in: updates.map((u) => u.key) }, NOT: { deleted: true } },
    select: { about: true },
  });
  const taken = new Set(talkedAbout.map((t) => t.about));
  let last = Infinity;
  return updates
    .map((subject) => ({ subject, at: (last = Math.min(subjectTime(subject), last - 1000)) }))
    .filter(({ subject, at }) => !taken.has(subject.key) && (!before || at < before.getTime()));
}

/**
 * Stories shows what teams published and the talk under it. Community shows what people start, and `experts` only
 * the verified ones. `official` is both kinds of official: see official.ts.
 */
export type Place = "news" | "people" | "experts" | "official";

/** The conversations that project cards point at. */
export async function projectThreads(): Promise<string[]> {
  const cards = await prisma.builderProject.findMany({ where: { threadId: { not: null } }, select: { threadId: true } });
  return cards.flatMap((c) => c.threadId ?? []);
}

const PINS = 3;
async function pinnedIn(board: string, viewer: Viewer): Promise<Row[]> {
  const rows = await prisma.thread.findMany({ where: { board: { name: board }, pinnedAt: { not: null }, NOT: { deleted: true } }, orderBy: { pinnedAt: "desc" }, take: PINS, include: withBoard });
  return rows.filter((t) => canReadThread(t, t.board.audience, viewer).allowed);
}

/** What people say and what teams do, in one stream, newest first. */
export async function streamPage({
  viewer,
  board,
  teams,
  boards = [],
  authors = [],
  place,
  kind,
  building = false,
  before = null,
  limit = 10,
}: {
  viewer: Viewer;
  board?: string | null;
  teams?: string[] | null;
  /** With `teams`, also everything in these communities. */
  boards?: string[];
  /** With `teams`, also what these people start under their own name. */
  authors?: string[];
  place?: Place | null;
  kind?: PostKind | null;
  /** Only posts a project card points at, or that their author marked as building. */
  building?: boolean;
  before?: Date | null;
  limit?: number;
}): Promise<StreamPage> {
  const where: Prisma.ThreadWhereInput = {
    board: board ? { name: board } : { name: { notIn: Array.from(RETIRED) } },
    ...(kind && { kind }),
    AND: [
      ...(teams ? [{ OR: [aboutTeams(teams), { board: { name: { in: boards } } }, startedBy(authors)] }] : []),
      ...(place === "news" ? [ABOUT_NEWS] : []),
      ...(place === "experts" ? [await startedByVerified()] : []),
      ...(place === "official" ? [{ OR: [...ORG_NEWS.OR, await startedByVerified()] }] : []),
      ...(building ? [{ OR: [{ kind: "build" }, { id: { in: await projectThreads() } }] }] : []),
    ],
  };
  const people = Boolean(kind) || building || place === "people" || place === "experts";
  // What a mod pinned stands first, once, in its own community.
  const pins = Boolean(board) && !teams && !kind && !building && place !== "experts" && place !== "official";
  const pinned = pins && !before ? await pinnedIn(board!, viewer) : [];
  const [threads, updates] = await Promise.all([
    threadsBefore(where, before, limit + 1, viewer, (t) => !(pins && t.pinnedAt) && (!people || !isUnderNews(t.about)) && !(place === "official" && isStory(t.about))),
    people ? [] : quietUpdates({ board, teams, stories: !place }, before),
  ]);
  const all: ({ at: number } & ({ row: Row } | { subject: Subject }))[] = [
    ...threads.map((row) => ({ at: row.bumpedAt.getTime(), row })),
    ...updates,
  ].sort((a, b) => b.at - a.at);
  const page = [...pinned.map((row) => ({ at: row.bumpedAt.getTime(), row })), ...all.slice(0, limit)];

  const shown = page.flatMap((i) => ("row" in i ? [i.row] : []));
  const [views, reactions, confirmed] = await Promise.all([
    viewThreads(shown, viewer),
    reactionsOn(page.flatMap((i) => ("subject" in i ? [i.subject.key] : [])), viewer.address),
    confirmedTeams(),
  ]);
  // What verified people post, or what is being built, is about the post itself. Without it there is nothing to list.
  const listed = await staysListed(shown, views, viewer, Boolean(kind) || building || place === "experts" || place === "official");
  const items = page
    .map(
      (i): StreamItem =>
        "row" in i
          ? views.get(i.row.id)!
          : updateView(i.subject, i.at, reactions.get(i.subject.key) ?? [], viewer, confirmed)
    )
    .filter((i) => i.type === "update" || listed.has(i.id));
  return { items, next: all.length > limit ? new Date(all[limit - 1].at).toISOString() : null };
}

/** Who everyone sees behind a post: a name, or the board's own id for somebody anonymous. */
const seenAs = (p: Pick<Post, "anonymous" | "walletAddress" | "posterId">) => (p.anonymous === false ? p.walletAddress.toLowerCase() : p.posterId);

/**
 * Which of these stay in a list. A post a moderator took down leaves it, and its replies stay at their own link.
 * When the author deleted it, the conversation stays for as long as somebody else says something in it that this
 * reader may read. "Somebody else" goes by what everyone sees, so what stays and what goes never says who wrote what.
 */
export async function staysListed(rows: Row[], views: Map<string, ThreadView>, viewer: Viewer, needsFirst = false): Promise<Set<string>> {
  const stays = await Promise.all(
    rows.map(async (t) => {
      if (views.get(t.id)!.first || isUnderNews(t.about)) return true;
      if (needsFirst) return false;
      const [first, ...rest] = await prisma.post.findMany({
        where: { threadId: t.id },
        orderBy: { createdAt: "asc" },
        select: { id: true, removed: true, audience: true, anonymous: true, walletAddress: true, posterId: true },
      });
      if (first?.removed !== "author") return false;
      const others = rest.filter((p) => seenAs(p) !== seenAs(first));
      return readablePosts(others, t.board.audience, t.audience, viewer).some((p) => !("withheld" in p));
    })
  );
  return new Set(rows.filter((_, i) => stays[i]).map((t) => t.id));
}

/** One conversation, whole. A quiet one that its board has hidden still opens from its own link. */
export async function wholeThread(id: string, viewer: Viewer): Promise<Conversation> {
  const row = await prisma.thread.findUnique({ where: { id }, include: { ...withBoard, posts: { orderBy: { createdAt: "asc" } } } });
  if (!row) throw new WorldError("This conversation is not here.", 404);
  const verdict = canReadThread(row, row.board.audience, viewer);
  if (!verdict.allowed) throw new WorldError(`This conversation is not here. ${describeMissing(verdict.missing)}`, 404);
  const [views, posts] = await Promise.all([viewThreads([row], viewer), viewPosts(row, row.posts, viewer)]);
  const thread = views.get(row.id)!;
  // The conversation itself says that its first post is gone. Once is enough.
  return { thread, posts: thread.gone ? posts.slice(1) : posts };
}

export const labelOf = (audience: unknown) => {
  const parsed = parseAudience(audience);
  return isRestricted(parsed) ? describeAudience(parsed) : null;
};

export async function viewThreads(rows: Row[], viewer: Viewer): Promise<Map<string, ThreadView>> {
  const subjects = rows.flatMap((t) => (t.about ? [t.about] : []));
  const [official, confirmed, events, linked, reactions, posts] = await Promise.all([
    officialAmong(rows),
    rows.some((t) => isOrgNews(t.about)) ? confirmedTeams() : new Set<string>(),
    eventsOf(rows.map((t) => t.id)),
    linkedOf(subjects),
    reactionsOn(subjects, viewer.address),
    Promise.all(
      rows.map(async (t) => {
        const [first, latest] = await Promise.all([
          prisma.post.findMany({ where: { threadId: t.id }, orderBy: { createdAt: "asc" }, take: 1 }),
          prisma.post.findMany({ where: { threadId: t.id }, orderBy: { createdAt: "desc" }, take: LATEST + 3 }),
        ]);
        const rest = latest.filter((p) => p.id !== first[0]?.id).reverse();
        const [open, ...others] = await viewPosts(t, [...first, ...rest], viewer);
        return {
          start: first[0],
          open: open && !("withheld" in open) ? open : null,
          gone: open && "withheld" in open && !isUnderNews(t.about) ? open.requirement : undefined,
          latest: others.filter((p): p is PostView => !("withheld" in p)).slice(-LATEST),
        };
      })
    ),
  ]);
  return new Map(
    rows.map((t, i) => [
      t.id,
      {
        type: "thread",
        id: t.id,
        at: t.bumpedAt.toISOString(),
        subject: titleOf(t, posts[i].start),
        // A post about an organisation that is not public here only stops pointing at it.
        about: viewer.publicTeams && waitsForYes(t.about, viewer.publicTeams) ? null : t.about ?? null,
        board: { name: t.board.name, title: boardTitle(t.board) },
        pinned: Boolean(t.pinnedAt),
        posts: t._count.posts,
        first: posts[i].open,
        ...(posts[i].gone && { gone: posts[i].gone }),
        latest: posts[i].latest,
        audienceLabel: labelOf(t.audience),
        reactions: (t.about && reactions.get(t.about)) || [],
        event: events.get(t.id) ?? null,
        kind: !posts[i].start?.removed && (t.kind === "build" || t.kind === "compete") ? t.kind : null,
        linked: linked.get(t.about ?? "") ?? null,
        official: official.has(t.id),
        confirmed: isOrgNews(t.about) && confirmed.has(t.about!.split(":")[1]),
        canReply: !official.has(t.id) || events.has(t.id) || Boolean(viewer.verified),
      },
    ])
  );
}

async function eventsOf(threads: string[]): Promise<Map<string, EventView>> {
  if (!threads.length) return new Map();
  const events = await prisma.liveEvent.findMany({ where: { threadId: { in: threads }, cancelled: false } });
  return new Map(events.map((e) => [e.threadId, eventView(e)]));
}

/** `posts` begins with the first post of the conversation. */
async function viewPosts(thread: Row, posts: Post[], viewer: Viewer): Promise<(PostView | WithheldView)[]> {
  // Decide who may read each post first. Only those go on to be looked up.
  const readable = readablePosts(posts, thread.board.audience, thread.audience, viewer);
  const open = readable.flatMap((p) => ("withheld" in p ? [] : [p]));
  const [authorOf, reactions] = await Promise.all([authorsOf(open), reactionsOn(open.map((p) => p.id), viewer.address)]);
  return readable.map((p) => {
    if ("withheld" in p) return p;
    const author = authorOf(p);
    return {
      id: p.id,
      comment: p.comment,
      imageHash: p.imageHash,
      createdAt: p.createdAt.toISOString(),
      author,
      seed: author.address ?? p.posterId,
      // Once the first post is gone nobody "started this": it would say who wrote what is no longer here.
      starter: p.isOp && p.anonymous === false && !posts[0].removed,
      mine: p.mine,
      replyTo: p.replyTo ?? null,
      audienceLabel: labelOf(p.audience),
      reactions: reactions.get(p.id) ?? [],
    };
  });
}

/** The conversation about something a team did, if it has started. */
export async function threadAbout(about: string) {
  const subject = await subjectOf(about);
  if (!subject || !isShared(subject)) return null;
  return prisma.thread.findFirst({ where: { about, NOT: { deleted: true } }, orderBy: { createdAt: "asc" }, select: { id: true } });
}
