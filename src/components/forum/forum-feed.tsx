"use client";

import { useState, useRef } from "react";
import Link from "next/link";
import { formatDistanceToNow } from "date-fns";
import { ChevronLeft, ChevronRight, MessageCircle } from "lucide-react";
import { useForumFeed, FeedThread } from "@/hooks/use-forum";
import { AudienceTag } from "@/components/forum/audience-picker";
import { cn } from "@/lib/utils";
import { PostMedia } from "@/components/forum/post-media";
import { RetroPixelAvatar } from "@/components/retro-pixel-avatar";

const ago = (when: string) => formatDistanceToNow(new Date(when), { addSuffix: true });

interface ForumFeedProps {
  initialBoard?: string | null;
}

/** Formats greentext (> quotes) and linebreaks in retro style */
function FormattedComment({ comment, maxLines = 4 }: { comment: string; maxLines?: number }) {
  const lines = comment.split("\n");
  const displayLines = lines.slice(0, maxLines);
  const isTruncated = lines.length > maxLines;

  return (
    <div className="feed-comment">
      {displayLines.map((line, idx) => {
        const isGreen = line.trim().startsWith(">");
        return (
          <p
            key={idx}
            className={cn(
              isGreen
                ? "text-[#5c7517] dark:text-[#b5d65a] font-semibold"
                : undefined
            )}
          >
            {line || "\u00A0"}
          </p>
        );
      })}
      {isTruncated && (
        <span className="feed-rest">Read the rest</span>
      )}
    </div>
  );
}

export function ForumFeed({ initialBoard = null }: ForumFeedProps) {
  const [currentPage, setCurrentPage] = useState(1);
  const feedContainerRef = useRef<HTMLDivElement>(null);

  const {
    data,
    isLoading,
  } = useForumFeed({
    page: currentPage,
    limit: 8,
    board: initialBoard,
  });

  const threads = data?.threads || [];
  const pagination = data?.pagination;
  const totalPages = pagination?.totalPages || 1;

  const handlePageChange = (newPage: number) => {
    if (newPage < 1 || newPage > totalPages || newPage === currentPage) return;
    setCurrentPage(newPage);
    if (feedContainerRef.current) {
      feedContainerRef.current.scrollIntoView({ behavior: "smooth", block: "start" });
    }
  };

  // Helper for rendering pagination page numbers
  const renderPaginationButtons = () => {
    if (totalPages <= 1) return null;

    const pages: (number | string)[] = [];
    const maxVisible = 5;

    if (totalPages <= maxVisible + 2) {
      for (let i = 1; i <= totalPages; i++) pages.push(i);
    } else {
      pages.push(1);
      if (currentPage > 3) pages.push("...");

      const start = Math.max(2, currentPage - 1);
      const end = Math.min(totalPages - 1, currentPage + 1);
      for (let i = start; i <= end; i++) pages.push(i);

      if (currentPage < totalPages - 2) pages.push("...");
      pages.push(totalPages);
    }

    return (
      <div className="flex items-center gap-1.5">
        {pages.map((p, i) =>
          typeof p === "number" ? (
            <button
              key={i}
              onClick={() => handlePageChange(p)}
              className={cn(
                "retro-btn h-8 min-w-8 px-2 text-xs",
                currentPage === p ? "retro-btn-blue" : "retro-btn-gray"
              )}
            >
              {p}
            </button>
          ) : (
            <span key={i} className="h-8 min-w-6 flex items-center justify-center text-xs text-muted-foreground font-bold">
              {p}
            </span>
          )
        )}
      </div>
    );
  };

  return (
    <section ref={feedContainerRef} className="space-y-3.5 scroll-mt-20">
      {/* Feed Items (each thread is its own card) */}
      <div className="space-y-3.5">
        {isLoading ? (
          <FeedSkeleton count={4} />
        ) : threads.length === 0 ? (
          <p className="home-empty">Nobody has posted yet. The first word is yours.</p>
        ) : (
          threads.map((thread) => (
            <FeedItem key={thread.id} thread={thread} />
          ))
        )}
      </div>

      {/* Centered Pagination Bar */}
      {!isLoading && totalPages > 1 && (
        <div className="pt-3 pb-1 flex items-center justify-center">
          <div className="flex items-center gap-1.5">
            <button
              onClick={() => handlePageChange(currentPage - 1)}
              disabled={currentPage <= 1}
              className="retro-btn retro-btn-gray h-8 px-3 text-xs inline-flex items-center gap-1"
            >
              <ChevronLeft className="w-3.5 h-3.5" />
              <span>Prev</span>
            </button>

            {renderPaginationButtons()}

            <button
              onClick={() => handlePageChange(currentPage + 1)}
              disabled={currentPage >= totalPages}
              className="retro-btn retro-btn-gray h-8 px-3 text-xs inline-flex items-center gap-1"
            >
              <span>Next</span>
              <ChevronRight className="w-3.5 h-3.5" />
            </button>
          </div>
        </div>
      )}
    </section>
  );
}

/** One thread: who said what, and the last things people answered. */
function FeedItem({ thread }: { thread: FeedThread }) {
  const op = thread.opPost;
  const replies = thread.previewReplies ?? [];
  const href = `/forum/thread/${thread.id}`;
  const named = op?.anonymous === false;
  const author = !named
    ? "Anonymous"
    : op?.user?.handle || op?.user?.username || (op?.walletAddress ? `${op.walletAddress.slice(0, 6)}...${op.walletAddress.slice(-4)}` : "Anonymous");
  const subject = thread.subject?.trim();
  const hasSubject = Boolean(subject) && !["untitled thread", "no subject"].includes(subject!.toLowerCase());

  return (
    <article className="feed-item">
      <RetroPixelAvatar
        face={named}
        avatarUrl={op?.user?.discordAvatar || op?.authorAvatar || null}
        seed={op?.walletAddress || op?.posterId || thread.id}
        size={44}
        alt=""
      />
      <div>
        <p className="feed-by">
          <b>{author}</b>
          <span>
            in <Link href={`/forum/${thread.board.name}`}>{thread.board.title || thread.board.name}</Link>, {ago(thread.createdAt)}
          </span>
          {thread.restricted && thread.audienceLabel && <AudienceTag label={thread.audienceLabel} />}
        </p>
        <Link href={href} className="feed-said">
          {hasSubject && <h3>{subject}</h3>}
          {op?.comment && <FormattedComment comment={op.comment} maxLines={4} />}
          {op?.imageHash && (
            <PostMedia src={op.imageHash} alt={subject || "Picture in this post"} interactive={false} className="feed-picture" />
          )}
        </Link>
        {replies.length > 0 && (
          <ul className="feed-replies">
            {replies.map((reply) => (
              <li key={reply.id}>
                <Link href={href}>
                  <b>{reply.authorName}</b> {reply.comment}
                </Link>
              </li>
            ))}
          </ul>
        )}
        <Link href={href} className="feed-answer">
          <MessageCircle aria-hidden="true" />
          {thread.replyCount === 0 ? "Be the first to reply" : `${thread.replyCount} ${thread.replyCount === 1 ? "reply" : "replies"}`}
        </Link>
      </div>
    </article>
  );
}

/** Where threads will be, while they load. */
function FeedSkeleton({ count = 3 }: { count?: number }) {
  return (
    <div className="home-waiting" aria-label="Loading">
      {Array.from({ length: count }, (_, i) => (
        <span key={i} className="!h-32" />
      ))}
    </div>
  );
}
