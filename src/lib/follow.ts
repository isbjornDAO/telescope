"use client";

import { useCallback, useSyncExternalStore } from "react";

/** Teams you follow. Kept on your own device: no account needed, and nobody else can see it. */
const KEY = "telescope-following";
const EVENT = "telescope-following";
const NONE: string[] = [];
let raw: string | null = null;
let list: string[] = NONE;

function read(): string[] {
  let now: string | null = null;
  try {
    now = localStorage.getItem(KEY);
  } catch {
    return list;
  }
  if (now !== raw) {
    raw = now;
    try {
      const parsed: unknown = JSON.parse(now ?? "[]");
      list = Array.isArray(parsed) ? parsed.filter((x): x is string => typeof x === "string") : NONE;
    } catch {
      list = NONE;
    }
  }
  return list;
}

function subscribe(tell: () => void) {
  addEventListener("storage", tell);
  addEventListener(EVENT, tell);
  return () => {
    removeEventListener("storage", tell);
    removeEventListener(EVENT, tell);
  };
}

export function useFollowing() {
  const following = useSyncExternalStore(subscribe, read, () => NONE);
  const toggle = useCallback((id: string) => {
    const now = read();
    const next = now.includes(id) ? now.filter((x) => x !== id) : [...now, id];
    try {
      localStorage.setItem(KEY, JSON.stringify(next));
    } catch {
      raw = null;
      list = next;
    }
    dispatchEvent(new Event(EVENT));
  }, []);
  return { following, toggle };
}
