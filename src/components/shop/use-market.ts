"use client";

import { useMemo, useSyncExternalStore } from "react";
import { useAccount } from "wagmi";
import { useWorldQuery } from "@/hooks/use-world";
import { BEFORE, offersTrades, puppetsOf } from "@/lib/market/read";
import type { MarketView, Price } from "@/lib/market/types";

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

const NONE: Price[] = [];

/**
 * What this wallet signed that is not in the shop any more: the puppet or the
 * money went elsewhere. It could count again later, so its maker is shown it.
 * Nothing while there is no trading to speak of, or while nobody knows.
 */
export function useAsleep(view: MarketView, me: string | null): Price[] {
  const trading = offersTrades(view) || view.listings.length + view.offers.length > 0;
  const { data } = useWorldQuery<{ asleep: Price[] | null }>(["market", "asleep", me], me ? `/api/market/orders?of=${me}&asleep` : null, { enabled: !!me && !!view.checkedAt && trading, refetchInterval: 60_000 });
  return data?.asleep ?? NONE;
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
