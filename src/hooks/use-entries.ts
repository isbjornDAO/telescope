"use client";

import { useWorldQuery } from "@/hooks/use-world";
import type { EntryView, VoteView } from "@/lib/impact";

/** Projects in the tournament, and the vote. */
export function useEntries() {
  const { data, refetch, isError } = useWorldQuery<{ entries: EntryView[]; vote: VoteView | null }>(["impact"], "/api/impact");
  return { entries: data?.entries ?? [], vote: data?.vote ?? null, refetch, isError };
}
