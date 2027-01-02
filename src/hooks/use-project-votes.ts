"use client";

import { useRef, useState } from "react";
import { useQueryClient } from "@tanstack/react-query";
import { useActor } from "@/hooks/use-forum";
import { useWorldQuery, worldFetch } from "@/hooks/use-world";
import type { Votes, VotesById } from "@/lib/project-votes";

const VOTES_URL = "/api/world/builder-projects/votes";
const KEY = ["world", "project-votes"];
const NONE: VotesById = {};
interface Answer { votes: VotesById }

/** Votes on every project. A tap shows at once, then settles on what the server says. */
export function useProjectVotes() {
  const qc = useQueryClient();
  const { ready } = useActor();
  const { data } = useWorldQuery<Answer>(KEY.slice(1), VOTES_URL);
  const [error, setError] = useState<string | null>(null);
  /** Signing in takes a moment. A second tap meanwhile would ask twice, or undo the first. */
  const asking = useRef(false);
  const of = (id: string): Votes => qc.getQueryData<Answer>(KEY)?.votes[id] ?? { count: 0, mine: false };
  const put = (id: string, to: Votes) => qc.setQueryData<Answer>(KEY, (was) => ({ votes: { ...was?.votes, [id]: to } }));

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
      put(id, await worldFetch<Votes>(VOTES_URL, { method: "POST", body: { id, on } }));
    } catch (e) {
      if (had) put(id, had);
      setError(e instanceof Error ? e.message : "That did not go through.");
    }
  };
  return { votes: data?.votes ?? NONE, vote, error };
}
