"use client";

import { useDeferredValue, useEffect, useMemo, useRef, useState } from "react";
import { ask } from "@/components/shop/use-address";
import { findPuppets, type Picked } from "@/lib/market/puppets";
import { offersBy } from "@/lib/market/read";
import type { MarketView, Price, Sale } from "@/lib/market/types";
import { inOrder, oneOf, pickedIn, SHOWS, SORTS, type Show, type Sort } from "@/lib/shelf";

export interface ShelfOf {
  show: Show;
  /** The pills, with how many puppets each would show. Null while nobody knows. */
  shows: { id: Show; count: number | null }[];
  typed: string;
  setTyped: (typed: string) => void;
  picked: Picked;
  sort: Sort;
  /** Everything that matches the search and the traits. */
  found: number[];
  /** What the chosen pill shows, in order. The arrows in a puppet's window walk along it. */
  list: number[];
  sold: Sale[];
  /** Whether the visitor has a puppet at all. */
  owns: boolean;
  /** The chosen pill waits for the market. */
  waiting: boolean;
}

/** What was typed, kept in the address a moment after the last letter. Back and "Show all" change it too. */
function useTyped(asked: string) {
  const [typed, setTyped] = useState(asked);
  const known = useRef(asked);
  useEffect(() => {
    if (asked === known.current) return;
    known.current = asked;
    setTyped(asked);
  }, [asked]);
  useEffect(() => {
    if (typed === known.current) return;
    const later = setTimeout(() => ask({ q: (known.current = typed) }), 300);
    return () => clearTimeout(later);
  }, [typed]);
  return [typed, setTyped] as const;
}

export function useShelf(address: URLSearchParams, view: MarketView, prices: Map<number, Price>, me: string | null, mine: number[], waiting: boolean, old = false): ShelfOf {
  const [typed, setTyped] = useTyped(address.get("q") ?? "");
  const words = useDeferredValue(typed);
  const picked = useMemo(() => pickedIn(address), [address]);
  const sort = oneOf(SORTS, address.get("sort"));
  const wanted = oneOf(SHOWS, address.get("show"));

  const found = useMemo(() => findPuppets(words, picked), [words, picked]);
  const in_ = useMemo(() => new Set(found), [found]);
  const sold = useMemo(() => view.sales.filter((s) => in_.has(s.id)), [view.sales, in_]);
  const own = useMemo(() => mine.filter((id) => in_.has(id)), [mine, in_]);
  const priced = useMemo(() => Array.from(prices.keys()).filter((id) => in_.has(id)).sort((a, b) => a - b), [prices, in_]);

  const owns = mine.length > 0;
  // Offers are taken back under "Yours", and so is what was signed long ago. Whoever has either gets there without a puppet too, and stays until they leave.
  const yours = owns || old || offersBy(view, me).length > 0 || (wanted === "yours" && !!me && !!view.checkedAt);
  const shows: ShelfOf["shows"] = [
    { id: "all", count: found.length },
    ...(prices.size || waiting ? [{ id: "sale" as const, count: waiting ? null : priced.length }] : []),
    ...(yours ? [{ id: "yours" as const, count: owns ? own.length : null }] : []),
    { id: "sold", count: sold.length },
  ];
  const show = shows.some((s) => s.id === wanted) ? wanted : "all";
  const list = useMemo(() => {
    if (show === "sold") return Array.from(new Set(sold.map((s) => s.id)));
    return inOrder(show === "sale" ? priced : show === "yours" ? own : found, prices, sort);
  }, [show, sold, priced, own, found, prices, sort]);

  return { show, shows, typed, setTyped, picked, sort, found, list, sold, owns, waiting: waiting && show === "sale" };
}
