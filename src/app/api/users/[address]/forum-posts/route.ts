import { NextRequest, NextResponse } from "next/server";
import { prisma } from "@/lib/prisma";
import { isOwner } from "@/lib/world/audience";
import { canReadPost } from "@/lib/world/forum-access";
import { viewerFromRequest } from "@/lib/world/viewer";

// Never executed at build time: this route touches the database.
export const dynamic = "force-dynamic";

export async function GET(
  req: NextRequest,
  { params }: { params: { address: string } }
) {
  try {
    const { address } = params;

    // Listing an anonymous post under a wallet names its author, so only the
    // author sees those. Everyone else also needs to be in each post's audience.
    const viewer = await viewerFromRequest(req);
    const own = isOwner(viewer, address);

    // Fetch user's forum posts with thread and board information
    const posts = await prisma.post.findMany({
      where: { walletAddress: address, ...(own ? {} : { anonymous: false }) },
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

    const readable = posts.filter((post) =>
      canReadPost(post, post.thread.board.audience, post.thread.audience, viewer)
    );

    const formattedPosts = readable.map(post => ({
      id: post.id,
      comment: post.comment,
      threadId: post.threadId,
      threadSubject: post.thread.subject,
      boardName: post.thread.board.name,
      boardTitle: post.thread.board.title,
      isOp: post.isOp,
      createdAt: post.createdAt,
      imageHash: post.imageHash,
    }));

    return NextResponse.json(formattedPosts, { headers: { "Cache-Control": "no-store" } });
  } catch (error) {
    console.error("Failed to fetch forum posts:", error);
    return NextResponse.json(
      { error: "Failed to fetch forum posts" },
      { status: 500 }
    );
  }
}
