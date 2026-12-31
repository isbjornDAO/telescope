"use client";

import { useEffect, useMemo, useState } from "react";
import { useQuery } from "@tanstack/react-query";
import { usePublicTeams } from "@/hooks/use-forum";
import { worldFetch } from "@/hooks/use-world";
import type { EventView } from "@/lib/forum/types";
import { fromDiscord, trips, worldDays, type DiscordEvent } from "@/lib/happenings";
import { fromLive, phaseOf } from "@/lib/live";

/** Telescope's own live events. Every page asks, for the dot on the Calendar tab, so the answer is kept a while. */
export function useLiveEvents() {
  const { data, refetch } = useQuery({
    queryKey: ["events"],
    queryFn: async () => (await worldFetch<{ events: EventView[] }>("/api/events")).events,
    staleTime: 60_000,
    refetchInterval: 5 * 60_000,
    retry: false,
  });
  // The bar at the top can have the answer before the rest of the page is awake, and the two must match what the server drew.
  const [awake, setAwake] = useState(false);
  useEffect(() => setAwake(true), []);
  return { data: awake ? data : undefined, refetch };
}

export const useOnAir = () => (useLiveEvents().data ?? []).some((e) => phaseOf(e) === "live");

/** The trips of organisations that are public here. */
const theirTrips = (publicTeams: string[]) => trips().filter((t) => publicTeams.some((id) => t.id.startsWith(`trip-${id}-`)));

/** Everything on the calendar as one list. Trips and world days show at once; live events and Discord join when they load. */
export function useHappenings() {
  const publicTeams = usePublicTeams();
  const { data: events } = useLiveEvents();
  const { data: discord } = useQuery({
    queryKey: ["discord", "events"],
    queryFn: async (): Promise<DiscordEvent[]> => {
      const res = await fetch("/api/discord/events");
      const { events } = res.ok ? await res.json() : { events: [] };
      return Array.isArray(events) ? events : [];
    },
    staleTime: 5 * 60_000,
  });
  return useMemo(() => [...(events ?? []).map((e) => fromLive(e)), ...(discord ?? []).map((e) => fromDiscord(e)), ...theirTrips(publicTeams), ...worldDays()], [events, discord, publicTeams]);
}
