"use client";

import Link from "next/link";
import { Lock } from "lucide-react";
import { useInfiniteQuery } from "@tanstack/react-query";
import { Button } from "@/components/ui/button";
import { shortName } from "@/components/community/communities";
import { Words } from "@/components/community/words";
import { PostMedia } from "@/components/forum/post-media";
import { worldFetch } from "@/hooks/use-world";
import { ago } from "@/lib/ago";
import type { CommentPage } from "@/lib/forum/types";

/** What one person said in reply, page by page. */
export function useComments(address: string | undefined) {
  const { data, ...rest } = useInfiniteQuery({
    queryKey: ["forum", "comments", address],
    queryFn: ({ pageParam }) => worldFetch<CommentPage>(`/api/users/${address}/comments${pageParam ? `?before=${encodeURIComponent(pageParam)}` : ""}`),
    initialPageParam: null as string | null,
    getNextPageParam: (last) => last.next,
    enabled: Boolean(address),
    staleTime: 20_000,
    retry: false,
  });
  return { ...rest, items: data?.pages.flatMap((p) => p.items) ?? [] };
}

/** Each reply under the name of the conversation it belongs to. The whole row opens that conversation. */
export function Comments({ address }: { address: string }) {
  const { items, hasNextPage, isFetchingNextPage, fetchNextPage } = useComments(address);
  return (
    <div className="profile-sheet">
      {items.map((c) => (
        <article key={c.id} className="comment">
          <p className="fine">
            Replied to <Link href={`/forum/thread/${c.threadId}`}>{c.title ?? "a conversation"}</Link>
          </p>
          {c.comment && <Words>{c.comment}</Words>}
          {c.imageHash && <PostMedia src={c.imageHash} alt="Added to this reply" className="said-picture" />}
          <p className="fine">
            {shortName(c.board)} · {ago(c.createdAt)}
            {c.audienceLabel && <> · <span className="said-closed"><Lock aria-hidden="true" /> {c.audienceLabel}</span></>}
          </p>
        </article>
      ))}
      {hasNextPage && (
        <Button type="button" variant="plain" size="sm" disabled={isFetchingNextPage} onClick={() => void fetchNextPage()}>
          {isFetchingNextPage ? "Loading" : "Show more"}
        </Button>
      )}
    </div>
  );
}
