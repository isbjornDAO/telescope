"use client";

import { useRef, useState } from "react";
import { useQueryClient } from "@tanstack/react-query";
import { useActor } from "@/hooks/use-forum";
import { useWorldQuery, worldFetch } from "@/hooks/use-world";
import type { Votes, VotesById } from "@/lib/project-votes";

const NONE: VotesById = {};
interface Answer { votes: VotesById }

/** Votes on every project. */
export const useProjectVotes = () => useVotes("project-votes", "/api/world/builder-projects/votes");
/** What people want from the shop, counted the same way. */
export const useWants = () => useVotes("merch-wants", "/api/shop/wants");

/** A tap shows at once, then settles on what the server says. */
function useVotes(name: string, url: string) {
  const key = ["world", name];
  const qc = useQueryClient();
  const { ready } = useActor();
  const { data } = useWorldQuery<Answer>([name], url);
  const [error, setError] = useState<string | null>(null);
  /** Signing in takes a moment. A second tap meanwhile would ask twice, or undo the first. */
  const asking = useRef(false);
  const of = (id: string): Votes => qc.getQueryData<Answer>(key)?.votes[id] ?? { count: 0, mine: false };
  const put = (id: string, to: Votes) => qc.setQueryData<Answer>(key, (was) => ({ votes: { ...was?.votes, [id]: to } }));

  const vote = async (id: string) => {
    if (asking.current) return;
    setError(null);
    // What the tap meant, by what it showed. Signing in can bring back a vote from before.
    const on = !of(id).mine;
    let had: Votes | null = null;
    try {
      asking.current = true;
      if (!(await ready().finally(() => (asking.current = false)))) return;
      if (of(id).mine === on) return;
      had = of(id);
      put(id, { count: Math.max(0, had.count + (on ? 1 : -1)), mine: on });
      put(id, await worldFetch<Votes>(url, { method: "POST", body: { id, on } }));
    } catch (e) {
      if (had) put(id, had);
      setError(e instanceof Error ? e.message : "That did not go through.");
    }
  };
  return { votes: data?.votes ?? NONE, vote, error };
}
