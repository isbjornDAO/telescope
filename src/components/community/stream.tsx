"use client";

import { Fragment, useEffect, useRef, type ReactNode } from "react";
import { ArrowUp } from "lucide-react";
import { StreamItem } from "@/components/community/stream-item";
import { useStream, type Filter } from "@/hooks/use-forum";

/** After this many pages the next one waits for a tap, so the end of the page can be reached. */
const BY_ITSELF = 4;

export function Stream({ board, team, between }: Filter & { /** Shown a little way down when there is no side column. */ between?: ReactNode }) {
  const { items, data, isLoading, isError, refetch, hasNextPage, fetchNextPage, isFetchingNextPage, waiting, showLatest } = useStream({ board, team });
  const top = useRef<HTMLDivElement>(null);
  const end = useRef<HTMLDivElement>(null);
  const byItself = hasNextPage && !isFetchingNextPage && (data?.pages.length ?? 0) < BY_ITSELF;

  useEffect(() => {
    if (!byItself || !end.current) return;
    const watch = new IntersectionObserver(([e]) => e.isIntersecting && void fetchNextPage(), { rootMargin: "900px" });
    watch.observe(end.current);
    return () => watch.disconnect();
  }, [byItself, fetchNextPage]);

  if (isLoading)
    return (
      <div className="stream home-waiting" aria-label="Loading">
        <span className="!h-32" />
        <span className="!h-32" />
        <span className="!h-32" />
      </div>
    );
  if (isError)
    return (
      <p className="home-empty">
        The conversations did not load. <button onClick={() => void refetch()}>Try again</button>
      </p>
    );
  return (
    <div className="stream" ref={top}>
      {waiting > 0 && (
        <button
          type="button"
          className="stream-new"
          onClick={() => {
            showLatest();
            top.current?.scrollIntoView({ behavior: "smooth" });
          }}
        >
          <ArrowUp aria-hidden="true" /> {waiting === 1 ? "New reply or post" : `${waiting} new`}
        </button>
      )}
      {items.length === 0 && <p className="home-empty">Quiet here. The first word is yours.</p>}
      {items.map((item, i) => (
        <Fragment key={item.type === "thread" ? item.id : item.key}>
          <StreamItem item={item} />
          {i === Math.min(2, items.length - 1) && between}
        </Fragment>
      ))}
      <div ref={end} />
      {hasNextPage && !byItself && (
        <button type="button" className="follow" disabled={isFetchingNextPage} onClick={() => void fetchNextPage()}>
          {isFetchingNextPage ? "Loading" : "Show more"}
        </button>
      )}
    </div>
  );
}
