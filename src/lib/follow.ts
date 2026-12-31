"use client";

import { useMemo, useSyncExternalStore } from "react";
import { useQuery, useQueryClient } from "@tanstack/react-query";
import { useWorldSession, worldFetch } from "@/hooks/use-world";
import { isPerson } from "@/lib/follow-id";

/**
 * Who you follow. On your account once you sign in, so it counts and comes along to your other devices. Until then
 * it stays on this device. Either way nobody else can see whom you follow.
 */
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

function keep(next: string[]) {
  try {
    localStorage.setItem(KEY, JSON.stringify(next));
  } catch {
    raw = null;
    list = next;
  }
  dispatchEvent(new Event(EVENT));
}

function subscribe(tell: () => void) {
  addEventListener("storage", tell);
  addEventListener(EVENT, tell);
  return () => {
    removeEventListener("storage", tell);
    removeEventListener(EVENT, tell);
  };
}

const API = "/api/forum/follows";
const send = async (ids: string[], on: boolean) => (await worldFetch<{ following: string[] }>(API, { method: "POST", body: { ids, on } })).following;

/** What the account follows. What was picked on this device before signing in moves there first, once. */
async function onAccount() {
  const picked = read();
  if (!picked.length) return (await worldFetch<{ following: string[] }>(API)).following;
  const following = await send(picked, true);
  keep(NONE);
  return following;
}

const countKey = (id: string) => ["follows", "of", id.toLowerCase()];

export function useFollowing() {
  const qc = useQueryClient();
  const { isSignedIn, me } = useWorldSession();
  const here = useSyncExternalStore(subscribe, read, () => NONE);
  const key = ["follows", "mine", me?.address];
  const { data = NONE } = useQuery({ queryKey: key, queryFn: onAccount, enabled: isSignedIn, staleTime: 60_000, retry: false });
  const all = isSignedIn ? data : here;
  const [following, people] = useMemo(() => [all.filter((id) => !isPerson(id)), all.filter(isPerson)], [all]);

  /** Shows at once, then settles on what the server says. */
  const toggle = async (given: string) => {
    const id = isPerson(given) ? given.toLowerCase() : given;
    const on = !all.includes(id);
    const next = on ? [...all, id] : all.filter((x) => x !== id);
    if (!isSignedIn) return keep(next);
    qc.setQueryData(key, next);
    qc.setQueryData<number>(countKey(id), (n) => (n === undefined ? n : Math.max(0, n + (on ? 1 : -1))));
    await send([id], on).catch(() => {});
    await qc.invalidateQueries({ queryKey: ["follows"] });
  };
  const follows = (id: string) => all.includes(isPerson(id) ? id.toLowerCase() : id);
  return { /** Organisations. */ following, people, follows, toggle };
}

/** How many accounts follow this person or organisation. */
export function useFollowers(id: string) {
  const { data } = useQuery({
    queryKey: countKey(id),
    queryFn: async () => (await worldFetch<{ followers: number }>(`${API}?of=${encodeURIComponent(id)}`)).followers,
    staleTime: 60_000,
    retry: false,
  });
  return data;
}
