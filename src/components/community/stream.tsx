"use client";

import { useEffect, useMemo, useRef, useState, type ReactNode } from "react";
import { ArrowUp } from "lucide-react";
import { StreamItem } from "@/components/community/stream-item";
import { usePublicTeams, useStream, type Filter } from "@/hooks/use-forum";
import { subjectTime, teamUpdates } from "@/lib/forum/about";
import type { StreamItem as Item } from "@/lib/forum/types";
import { glide } from "@/lib/utils";

/** After this many pages the next one waits for a tap, so the end of the page can be reached. */
const BY_ITSELF = 4;
/** How many a short stream starts with. look.css hides the rest. */
const FEW = 5;

interface Props extends Filter {
  /** Beside something else: a few items, and more only when asked. */
  short?: boolean;
  /** What stands here when nothing has been said. */
  empty?: ReactNode;
}

export function Stream({ short, empty = <p className="home-empty">Quiet here. The first word is yours.</p>, ...filter }: Props) {
  const { items: loaded, data, isLoading: loading, isError: failed, refetch, hasNextPage, fetchNextPage, isFetchingNextPage, waiting, showLatest } = useStream(filter);
  const publicTeams = usePublicTeams();
  const [all, setAll] = useState(false);
  // Team news is part of the page itself, so it is there at once and stays when the forum does not answer.
  const known = useMemo(() => ((filter.view === "official" ? loading || failed : failed && !filter.place && !filter.view && !filter.kind && !filter.busy) ? newsWeHave(filter, publicTeams) : []), [filter, publicTeams, loading, failed]);
  const items = known.length ? known : loaded;
  const [isLoading, isError] = known.length ? [false, false] : [loading, failed];
  const top = useRef<HTMLDivElement>(null);
  const end = useRef<HTMLDivElement>(null);
  const byItself = !short && hasNextPage && !isFetchingNextPage && (data?.pages.length ?? 0) < BY_ITSELF;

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
    <div className="stream" ref={top} data-short={short && !all ? "" : undefined}>
      {waiting > 0 && (
        <button
          type="button"
          className="stream-new"
          onClick={() => {
            showLatest();
            top.current?.scrollIntoView({ behavior: glide() });
          }}
        >
          <ArrowUp aria-hidden="true" /> {waiting === 1 ? "New reply or post" : `${waiting} new`}
        </button>
      )}
      {items.length === 0 && empty}
      {failed && !filter.view && (
        <p className="stream-note">
          What people posted did not load. <button onClick={() => void refetch()}>Try again</button>
        </p>
      )}
      {items.map((item) => (
        <StreamItem key={item.type === "thread" ? item.id : item.key} item={item} />
      ))}
      <div ref={end} />
      {((hasNextPage && !byItself) || (short && !all && items.length > FEW)) && (
        <button
          type="button"
          className="follow"
          disabled={isFetchingNextPage}
          onClick={() => {
            if (hasNextPage && (all || !short)) void fetchNextPage();
            setAll(true);
          }}
        >
          {isFetchingNextPage ? "Loading" : "Show more"}
        </button>
      )}
    </div>
  );
}

const newsWeHave = ({ board, team, teams = team ? [team] : undefined }: Filter, publicTeams: string[]): Item[] =>
  teamUpdates({ board, teams: publicTeams.filter((id) => !teams || teams.includes(id)), today: new Date().toISOString().slice(0, 10) }).map((s) => ({
    type: "update",
    key: s.key,
    at: new Date(subjectTime(s)).toISOString(),
    reactions: [],
    linked: null,
  }));
