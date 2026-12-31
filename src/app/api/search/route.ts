import { NextRequest, NextResponse } from "next/server";
import { prisma } from "@/lib/prisma";
import { titleOf } from "@/lib/forum/about";
import { canReadThread } from "@/lib/world/forum-access";
import { isRestricted, parseAudience } from "@/lib/world/audience";
import { viewerFromRequest } from "@/lib/world/viewer";
import { boardTitle } from "@/lib/forum-boards";
import { STARTING, isStartingName } from "@/lib/world/new-user";
import type { Found } from "@/lib/search";

// Never executed at build time: this route touches the database.
export const dynamic = "force-dynamic";

const MOST = 6;
const short = (text: string) => (text.length > 110 ? `${text.slice(0, 107)}...` : text);

/** Posts, people and projects that match. A conversation you may not read is never named, not even as a count. */
export async function GET(req: NextRequest) {
  // Names are shown as "@name", so that is how people type them.
  const q = (req.nextUrl.searchParams.get("q") ?? "").trim().replace(/^@/, "").slice(0, 80);
  if (q.length < 2) return NextResponse.json({ found: [] });
  const like = { contains: q, mode: "insensitive" as const };
  try {
    const viewer = await viewerFromRequest(req);
    const [threads, people, projects] = await Promise.all([
      prisma.thread.findMany({
        where: { NOT: { deleted: true }, OR: [{ subject: like }, { posts: { some: { comment: like } } }] },
        orderBy: { bumpedAt: "desc" },
        take: MOST * 5,
        include: {
          board: { select: { name: true, title: true, audience: true } },
          posts: { orderBy: { createdAt: "asc" }, select: { comment: true, audience: true, walletAddress: true, removed: true } },
        },
      }),
      prisma.user.findMany({
        // Someone who has not picked a name yet cannot be looked for by the one we lent them.
        where: { OR: [{ handle: like, NOT: { handle: { startsWith: STARTING } } }, { username: like }] },
        take: MOST,
        select: { address: true, handle: true, username: true, level: true },
      }),
      prisma.builderProject.findMany({
        where: { OR: [{ title: like }, { summary: like }] },
        orderBy: { updatedAt: "desc" },
        take: MOST,
        select: { id: true, title: true, summary: true },
      }),
    ]);

    const wanted = q.toLowerCase();
    const topics = threads
      .filter((t) => canReadThread(t, t.board.audience, viewer).allowed)
      .flatMap((t): Found[] => {
        // Only a post open to everyone can put this topic in the list, or be quoted in it.
        const open = t.posts.filter((p) => !p.removed && !isRestricted(parseAudience(p.audience)));
        const said = open.find((p) => p.comment.toLowerCase().includes(wanted));
        const named = titleOf(t, t.posts[0]);
        if (!said && !named?.toLowerCase().includes(wanted)) return [];
        const title = named || open[0]?.comment || "Untitled";
        return [{ kind: "Posts", title: short(title), note: said && said.comment !== title ? short(said.comment) : boardTitle(t.board), href: `/forum/thread/${t.id}` }];
      })
      .slice(0, MOST);

    const found: Found[] = [
      ...topics,
      ...people.map((p): Found => ({ kind: "People", title: isStartingName(p.handle) && p.username ? p.username : `@${p.handle}`, note: `Level ${p.level}`, href: `/profile/${p.address}` })),
      ...projects.map((p): Found => ({ kind: "Projects", title: p.title, note: short(p.summary), href: `/projects?project=${p.id}` })),
    ];
    return NextResponse.json({ found }, { headers: { "Cache-Control": "private, no-store" } });
  } catch (error) {
    console.error("Search failed:", error);
    return NextResponse.json({ error: "Search did not answer." }, { status: 500 });
  }
}
