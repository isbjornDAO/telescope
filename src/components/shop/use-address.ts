"use client";

import { useEffect } from "react";
import { useSearchParams } from "next/navigation";
import { addressWith } from "@/lib/shelf";

export type Changes = Record<string, string | number | null>;

const next = (changes: Changes) => addressWith(window.location.pathname, window.location.search, changes);

/** Changes what the address asks for, without loading the page again. */
export const ask = (changes: Changes) => window.history.replaceState({ over: window.history.state?.over }, "", next(changes));

/** Opens a window over the shop. It gets its own place in the history, so Back closes it. */
export const openOver = (changes: Changes) => window.history.pushState({ over: true }, "", next(changes));

/** Closes it again: one step back when we opened it here, or a clean address when somebody came straight to it. */
export const closeOver = (changes: Changes) => (window.history.state?.over ? window.history.back() : ask(changes));

/** After a window closes the keyboard goes back to what opened it: the copy on screen, when a puppet stands in two places. */
export function toCard(which: string) {
  const cards = Array.from(document.querySelectorAll<HTMLElement>(which));
  const seen = cards.find((c) => { const { top, bottom } = c.getBoundingClientRect(); return bottom > 0 && top < window.innerHeight; });
  (seen ?? cards[cards.length - 1])?.focus();
}

/** Goes to the start of all puppets. */
export function toShelf() {
  const title = document.getElementById("all-puppets");
  title?.focus({ preventScroll: true });
  title?.scrollIntoView();
}

/** What the address of a page of the shop asks for: a puppet, a search, traits. */
export function useAddress() {
  // The page-turn effect (next-view-transitions) waits for a new path after every Back, and holds the page still for
  // four seconds when only the part after the question mark changed. So while a page is open, it answers Back itself.
  useEffect(() => {
    const page = window.location.pathname;
    const back = (e: PopStateEvent) => {
      if (window.location.pathname !== page) return;
      e.stopImmediatePropagation();
      ask({});
    };
    window.addEventListener("popstate", back, true);
    return () => window.removeEventListener("popstate", back, true);
  }, []);
  return useSearchParams();
}
