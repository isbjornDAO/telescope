"use client";

import { useWorldQuery } from "@/hooks/use-world";
import type { EntryView } from "@/lib/impact";

/** Projects in the tournament. */
export function useEntries() {
  const { data, refetch, isError } = useWorldQuery<{ entries: EntryView[] }>(["impact"], "/api/impact");
  return { entries: data?.entries ?? [], refetch, isError };
}
