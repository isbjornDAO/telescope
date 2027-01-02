"use client";

import { useMemo, useSyncExternalStore } from "react";
import { useQuery, useQueryClient } from "@tanstack/react-query";
import { COMMUNITIES, useCommunities } from "@/components/community/communities";
import { toast } from "@/hooks/use-toast";
import { useWorldSession, worldFetch } from "@/hooks/use-world";
import type { Reads } from "@/lib/reads";

/** What the world is reading about, by story. Nothing until it answers, and nothing if it does not. */
export function useReads(on: boolean) {
  const { data, isPending } = useQuery({ queryKey: ["stories", "reads"], queryFn: async () => (await worldFetch<{ reads: Record<string, Reads> }>("/api/stories/reads")).reads, staleTime: 60 * 60_000, retry: false, enabled: on });
  return { reads: data, waiting: on && isPending };
}

const KEY = "telescope-topics";
const NONE = "";
const read = () => {
  try {
    return localStorage.getItem(KEY) ?? NONE;
  } catch {
    return NONE;
  }
};
const subscribe = (tell: () => void) => {
  addEventListener("storage", tell);
  addEventListener(KEY, tell);
  return () => {
    removeEventListener("storage", tell);
    removeEventListener(KEY, tell);
  };
};
const keep = (topics: string[]) => {
  try {
    localStorage.setItem(KEY, topics.join(","));
  } catch {
    // Private windows may refuse. The pick is then gone with the page.
  }
  dispatchEvent(new Event(KEY));
};

/** The categories you follow. On your account they are the same ones Community follows. Without one they stay on this device. */
export function useTopics() {
  const { isSignedIn } = useWorldSession();
  const qc = useQueryClient();
  const here = useSyncExternalStore(subscribe, read, () => NONE);
  const all = useCommunities();
  const topics = useMemo(() => {
    const picked = here.split(",").filter(Boolean);
    return isSignedIn ? Array.from(new Set([...picked, ...all.flatMap((c) => (c.joined ? c.name : []))])) : picked;
  }, [here, isSignedIn, all]);

  const toggle = async (board: string) => {
    const on = !topics.includes(board);
    const before = read().split(",").filter(Boolean);
    keep(on ? [...before, board] : before.filter((b) => b !== board));
    if (!isSignedIn) return;
    try {
      await worldFetch("/api/forum/communities", { method: "POST", body: { board, on } });
      await qc.invalidateQueries({ queryKey: COMMUNITIES });
    } catch (e) {
      keep(before);
      toast({ title: e instanceof Error ? e.message : "That did not go through.", variant: "destructive" });
    }
  };
  return { topics, toggle };
}
