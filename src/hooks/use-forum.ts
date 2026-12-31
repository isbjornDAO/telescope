"use client";

import { useEffect, useState } from "react";
import { useInfiniteQuery, useQuery, useQueryClient, type InfiniteData } from "@tanstack/react-query";
import { useSignIn } from "@/components/sign-in/context";
import { useWorldSession, worldFetch } from "@/hooks/use-world";
import type { Reaction } from "@/lib/forum/reactions";
import type { TeamTalk } from "@/lib/forum/busy";
import type { Place } from "@/lib/forum/stream";
import type { AboutView, Conversation, PostKind, StreamPage } from "@/lib/forum/types";

export interface Filter {
  board?: string;
  team?: string;
  /** Only these teams: the ones a visitor follows. */
  teams?: string[];
  /** With `teams`, also everything in these communities: the ones they joined. */
  boards?: string[];
  place?: Place;
  /** What organisations and verified people put out, or posts tied to a project. */
  view?: "official" | "building";
  kind?: PostKind;
  /** What people talked about lately comes first. */
  busy?: boolean;
  /** The first page has the liveliest first. Everything after it is newest first. */
  top?: boolean;
  /** One person's address: only what they posted under their own name. */
  by?: string;
}

const LIVE = 20_000;
const asked = ({ board, team, teams, boards, place, view, kind, busy, top, by }: Filter) =>
  new URLSearchParams({
    ...(board && { board }),
    ...(team && { team }),
    ...(teams && { teams: teams.join(",") }),
    ...(boards?.length && { boards: boards.join(",") }),
    ...(place && { place }),
    ...(view && { view }),
    ...(kind && { kind }),
    ...(busy && { sort: "busy" }),
    ...(top && { sort: "top" }),
    ...(by && { by }),
  }).toString();
const streamUrl = (filter: Filter, before: string | null) => `/api/forum/feed?${asked(filter)}${before ? `&before=${encodeURIComponent(before)}` : ""}`;

/** The stream, page by page, and how many conversations moved since it was loaded. */
export function useStream(filter: Filter) {
  const qc = useQueryClient();
  const key = ["forum", "stream", asked(filter)];
  const stream = useInfiniteQuery({
    queryKey: key,
    queryFn: ({ pageParam }) => worldFetch<StreamPage>(streamUrl(filter, pageParam)),
    initialPageParam: null as string | null,
    getNextPageParam: (last) => last.next,
    staleTime: LIVE,
    refetchOnWindowFocus: false,
  });
  // Looks again while the tab is open. What it finds waits behind a button, so nothing moves while you read.
  const { data: latest } = useQuery({
    queryKey: ["forum", "latest", ...key.slice(2)],
    queryFn: () => worldFetch<StreamPage>(streamUrl(filter, null)),
    enabled: stream.isSuccess,
    initialData: () => stream.data?.pages[0],
    refetchInterval: LIVE,
    staleTime: LIVE,
  });
  const seen = newestTalk(stream.data?.pages[0]);
  const waiting = latest?.items.filter((i) => i.type === "thread" && i.at > seen).length ?? 0;
  const showLatest = () => qc.setQueryData<InfiniteData<StreamPage, string | null>>(key, { pages: [latest!], pageParams: [null] });
  return { ...stream, items: stream.data?.pages.flatMap((p) => p.items) ?? [], waiting, showLatest };
}

const newestTalk = (page?: StreamPage) => page?.items.reduce((at, i) => (i.type === "thread" && i.at > at ? i.at : at), "") ?? "";

/** One whole conversation, kept fresh while it is open. */
export const useConversation = (id: string | undefined) =>
  useQuery({
    queryKey: ["forum", "thread", id],
    queryFn: () => worldFetch<Conversation>(`/api/forum/threads/${id}`),
    enabled: Boolean(id),
    refetchInterval: LIVE / 2,
    retry: false,
  });

/** How much people talked about each team lately. Nothing until it answers, and nothing if it does not. */
export function useTalkPerTeam() {
  const { data } = useQuery({ queryKey: ["forum", "trending"], queryFn: () => worldFetch<{ teams: Record<string, TeamTalk> }>("/api/forum/trending"), staleTime: 5 * 60_000, retry: false });
  return data?.teams;
}

/** Organisations with a verified person here. Only these get the organisation tick. */
export function useConfirmed() {
  const { data } = useQuery({ queryKey: ["forum", "confirmed"], queryFn: () => worldFetch<{ teams: string[] }>("/api/forum/official"), staleTime: 5 * 60_000, retry: false });
  return data?.teams;
}

/** What verified people started lately. */
export function useExperts(board?: string) {
  const { data } = useQuery({ queryKey: ["forum", "experts", board], queryFn: () => worldFetch<StreamPage>(streamUrl({ place: "experts", board }, null)), staleTime: 5 * 60_000, retry: false });
  return (data?.items ?? []).flatMap((i) => (i.type === "thread" && i.first ? [{ id: i.id, posts: i.posts, first: i.first }] : []));
}

export const useAbout = (about: string | null) =>
  useQuery({
    queryKey: ["forum", "about", about],
    queryFn: () => worldFetch<AboutView>(`/api/forum/about?about=${encodeURIComponent(about!)}`),
    enabled: Boolean(about),
    refetchInterval: LIVE,
    retry: false,
  });

/** Who is here, and a way to make sure somebody is before they post, react or vote. */
export function useActor() {
  const { open } = useSignIn();
  const { isConnected, isSignedIn, signIn, me, address } = useWorldSession();
  /** False when the Connect window had to open first. */
  const ready = async () => {
    if (!isConnected) {
      open();
      return false;
    }
    if (!isSignedIn) await signIn.mutateAsync();
    return true;
  };
  const name = me?.handle || me?.name || (address ? `${address.slice(0, 6)}...${address.slice(-4)}` : null);
  return { isConnected, me, address, name, ready };
}

/** Emoji on one post or one piece of news. Shows at once, then settles on what the server says. */
export function useReactions(target: string, from: Reaction[]) {
  const [list, setList] = useState(from);
  const [error, setError] = useState<string | null>(null);
  const { ready } = useActor();
  useEffect(() => setList(from), [from]);

  const toggle = async (emoji: string) => {
    setError(null);
    const had = list;
    // An example is not in the database. It still moves, so you can feel how it works.
    if (target.startsWith("example-")) return setList(flip(had, emoji, !had.find((r) => r.emoji === emoji)?.mine));
    try {
      if (!(await ready())) return;
      const on = !had.find((r) => r.emoji === emoji)?.mine;
      setList(flip(had, emoji, on));
      const { reactions } = await worldFetch<{ reactions: Reaction[] }>("/api/forum/reactions", { method: "POST", body: { target, emoji, on } });
      setList(reactions);
    } catch (e) {
      setList(had);
      setError(e instanceof Error ? e.message : "That did not go through.");
    }
  };
  return { list, toggle, error };
}

function flip(list: Reaction[], emoji: string, on: boolean): Reaction[] {
  if (!list.some((r) => r.emoji === emoji)) return [...list, { emoji, count: 1, mine: true }];
  return list.map((r) => (r.emoji === emoji ? { emoji, count: r.count + (on ? 1 : -1), mine: on } : r)).filter((r) => r.count > 0);
}
