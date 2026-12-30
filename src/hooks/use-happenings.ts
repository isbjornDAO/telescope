"use client";

import { useMemo } from "react";
import { useQuery } from "@tanstack/react-query";
import { fromDiscord, trips, type DiscordEvent } from "@/lib/happenings";

/** Live events from Discord and the teams' own trips, as one list. Trips show at once; events join when they load. */
export function useHappenings() {
  const { data } = useQuery({
    queryKey: ["discord", "events"],
    queryFn: async (): Promise<DiscordEvent[]> => {
      const res = await fetch("/api/discord/events");
      const { events } = res.ok ? await res.json() : { events: [] };
      return Array.isArray(events) ? events : [];
    },
    staleTime: 5 * 60_000,
  });
  return useMemo(() => [...(data ?? []).map((e) => fromDiscord(e)), ...trips()], [data]);
}
