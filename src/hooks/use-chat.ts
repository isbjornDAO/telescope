"use client";

import { useEffect, useMemo, useRef, useState } from "react";
import { useQuery } from "@tanstack/react-query";
import { WorldApiError, worldFetch } from "@/hooks/use-world";
import type { ChatLine } from "@/lib/forum/chat";

const LIVE = 3_000;
/** How long a sent line waits to turn up in the shared list, which can be a few seconds old. */
const WAIT = 15_000;
const MINE = "telescope-chat-mine";
const NONE: ChatLine[] = [];

export interface Line extends ChatLine {
  /** Shown already, not saved yet. */
  sending?: boolean;
}

const gone = (error: unknown) => error instanceof WorldApiError && error.status === 404;

/** One room's chat, looked at again every few seconds while the tab is open. */
export function useChat(room: string) {
  const [own, setOwn] = useState<Line[]>([]);
  const [removed, setRemoved] = useState<string[]>([]);
  const [mine, setMine] = useMine();
  const count = useRef(0);
  const { data, dataUpdatedAt, isLoading, isError } = useQuery({
    queryKey: ["chat", room],
    queryFn: async () => (await worldFetch<{ messages: ChatLine[] }>(`/api/chat?room=${encodeURIComponent(room)}`)).messages,
    refetchInterval: (query) => (gone(query.state.error) ? false : LIVE),
    refetchIntervalInBackground: false,
    retry: false,
  });
  const shared = data ?? NONE;

  // Once a line is in the shared list, that list decides, so a line an admin took down goes away here too.
  useEffect(() => {
    const here = new Set(shared.map((l) => l.id));
    setOwn((was) => {
      const still = was.filter((l) => l.sending || (!here.has(l.id) && Date.now() - Date.parse(l.createdAt) < WAIT));
      return still.length === was.length ? was : still;
    });
  }, [shared, dataUpdatedAt]);

  const lines = useMemo<Line[]>(() => {
    const here = new Set(shared.map((l) => l.id));
    return [...shared, ...own.filter((l) => !here.has(l.id))].filter((l) => !removed.includes(l.id));
  }, [shared, own, removed]);

  /** Shows at once. Throws when it could not be sent, and takes the line away again. */
  const say = async (text: string, anonymous: boolean, author: ChatLine["author"], ring?: ChatLine["ring"]) => {
    const id = `sending-${++count.current}`;
    setOwn((was) => [...was, { id, text, createdAt: new Date().toISOString(), seed: author.address ?? id, author, ring, sending: true }]);
    try {
      const { message } = await worldFetch<{ message: ChatLine }>(`/api/chat?room=${encodeURIComponent(room)}`, { method: "POST", body: { text, anonymous } });
      setMine(message.id);
      setOwn((was) => was.map((l) => (l.id === id ? message : l)));
    } catch (e) {
      setOwn((was) => was.filter((l) => l.id !== id));
      throw e;
    }
  };

  const remove = async (id: string) => {
    setRemoved((was) => [...was, id]);
    try {
      await worldFetch(`/api/chat/${id}`, { method: "DELETE" });
    } catch (e) {
      setRemoved((was) => was.filter((r) => r !== id));
      throw e;
    }
  };

  return { lines, mine, isLoading, isError: isError && !data, say, remove };
}

/** What this browser sent. The server never says which lines are yours, because everyone gets the same list. */
function useMine() {
  const [mine, setMine] = useState<string[]>([]);
  useEffect(() => {
    try {
      setMine(JSON.parse(sessionStorage.getItem(MINE) ?? "[]"));
    } catch {
      setMine([]);
    }
  }, []);
  const add = (id: string) =>
    setMine((was) => {
      const now = [...was, id].slice(-100);
      try {
        sessionStorage.setItem(MINE, JSON.stringify(now));
      } catch {
        // Private windows can refuse storage. It still works until the page closes.
      }
      return now;
    });
  return [mine, add] as const;
}
