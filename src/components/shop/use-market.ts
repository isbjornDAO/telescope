"use client";

import { useMemo, useSyncExternalStore } from "react";
import { useAccount } from "wagmi";
import { useWorldQuery } from "@/hooks/use-world";
import { BEFORE, puppetsOf } from "@/lib/market/read";
import type { MarketView } from "@/lib/market/types";

export const MARKET_KEY = ["world", "market"];

type Change = (view: MarketView) => MarketView;

/** What a trade of this visit changed, laid over what the shop says until the shop has heard of it too. */
let laid: { until: number; change: Change }[] = [];
let changes = 0;
const watchers = new Set<() => void>();
const watch = (tell: () => void) => {
  watchers.add(tell);
  return () => void watchers.delete(tell);
};

/** Shows a finished trade at once. The shop itself can be a few seconds behind. */
export function layOver(change: Change) {
  laid = [...laid, { until: Date.now() + 30_000, change }];
  changes++;
  watchers.forEach((tell) => tell());
}

/** Puppets, prices and sales, and which puppets are yours. Asks again twice a minute, because prices move. */
export function useMarket() {
  const { address } = useAccount();
  const { data, isLoading } = useWorldQuery<MarketView>(["market"], "/api/market", { refetchInterval: 30_000 });
  const laidNow = useSyncExternalStore(watch, () => changes, () => 0);
  const view = useMemo(() => {
    const told = data ?? BEFORE;
    // A change with nothing left to change: the shop has heard of it.
    laid = laid.filter((l) => l.until > Date.now() && l.change(told) !== told);
    return laid.reduce((now, l) => l.change(now), told);
    // eslint-disable-next-line react-hooks/exhaustive-deps -- `laidNow` says that the list above grew
  }, [data, laidNow]);
  const me = address ?? null;
  const mine = useMemo(() => puppetsOf(view, me), [view, me]);
  return { view, loading: isLoading, me, mine };
}
