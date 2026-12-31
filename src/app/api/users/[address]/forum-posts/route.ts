import { NextRequest, NextResponse } from "next/server";
import { prisma } from "@/lib/prisma";
import { boardTitle } from "@/lib/forum-boards";
import { isRestricted, parseAudience } from "@/lib/world/audience";

// Never executed at build time: this route touches the database.
export const dynamic = "force-dynamic";

export async function GET(
  req: NextRequest,
  { params }: { params: { address: string } }
) {
  try {
    const { address } = params;

    // Fetch user's forum posts with thread and board information
    const posts = await prisma.post.findMany({
      // A profile is public: only posts signed with a name and open to everyone belong on it.
      where: { walletAddress: address, anonymous: false, NOT: { removed: { in: ["author", "moderator"] } } },
      include: {
        thread: {
          include: {
            board: {
              select: {
                name: true,
                title: true,
                audience: true,
              }
            }
          }
        }
      },
      orderBy: { createdAt: 'desc' },
      take: 50, // Limit to most recent 50 posts
    });

    const open = posts.filter((p) => ![p.audience, p.thread.audience, p.thread.board.audience].some((a) => isRestricted(parseAudience(a))));
    const formattedPosts = open.map(post => ({
      id: post.id,
      comment: post.comment,
      threadId: post.threadId,
      threadSubject: post.thread.subject,
      boardName: post.thread.board.name,
      boardTitle: boardTitle(post.thread.board),
      isOp: post.isOp,
      createdAt: post.createdAt,
      imageHash: post.imageHash,
    }));

    return NextResponse.json(formattedPosts);
  } catch (error) {
    console.error("Failed to fetch forum posts:", error);
    return NextResponse.json(
      { error: "Failed to fetch forum posts" },
      { status: 500 }
    );
  }
}
