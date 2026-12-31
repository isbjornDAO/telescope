"use client";

import { useMemo } from "react";
import { useAccount } from "wagmi";
import { useWorldQuery } from "@/hooks/use-world";
import { BEFORE, puppetsOf } from "@/lib/market/read";
import type { MarketView } from "@/lib/market/types";

export const MARKET_KEY = ["world", "market"];

/** Puppets, prices and sales, and which puppets are yours. Asks again twice a minute, because prices move. */
export function useMarket() {
  const { address } = useAccount();
  const { data, isLoading } = useWorldQuery<MarketView>(["market"], "/api/market", { refetchInterval: 30_000 });
  const view = data ?? BEFORE;
  const me = address ?? null;
  const mine = useMemo(() => puppetsOf(view, me), [view, me]);
  return { view, loading: isLoading, me, mine };
}
