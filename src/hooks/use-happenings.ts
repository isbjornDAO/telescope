"use client";

import { useEffect, useMemo, useState } from "react";
import { useQuery, useQueryClient } from "@tanstack/react-query";
import { usePublicTeams } from "@/hooks/use-forum";
import { worldFetch } from "@/hooks/use-world";
import type { EventView } from "@/lib/forum/types";
import { fromDiscord, trips, worldDays, type DiscordEvent } from "@/lib/happenings";
import { fromLive, phaseOf } from "@/lib/live";

const EVENTS = ["events"];

/** Telescope's own live events. Every page asks, for the dot on the Community tab, so the answer is kept a while. */
export function useLiveEvents() {
  const qc = useQueryClient();
  const { data, isLoading } = useQuery({
    queryKey: EVENTS,
    queryFn: async () => (await worldFetch<{ events: EventView[] }>("/api/events")).events,
    staleTime: 60_000,
    refetchInterval: 5 * 60_000,
    retry: false,
  });
  // The bar at the top can have the answer before the rest of the page is awake, and the two must match what the server drew.
  const [awake, setAwake] = useState(false);
  useEffect(() => setAwake(true), []);
  // The list the server gives can be half a minute old, so what you just changed goes in here by hand.
  const change = (id: string, event?: EventView) =>
    qc.setQueryData<EventView[]>(EVENTS, (list = []) => [...list.filter((e) => e.id !== id), ...(event ? [event] : [])].sort((a, b) => a.startsAt.localeCompare(b.startsAt)));
  return { data: awake ? data : undefined, isLoading: !awake || isLoading, change };
}

export const useOnAir = () => (useLiveEvents().data ?? []).some((e) => phaseOf(e) === "live");

/** Everything on the calendar as one list. Trips and world days show at once; live events and Discord join when they load. */
export function useHappenings() {
  const publicTeams = usePublicTeams();
  const { data: events } = useLiveEvents();
  const { data: discord } = useQuery({
    queryKey: ["discord", "events"],
    queryFn: async (): Promise<{ events: DiscordEvent[]; on: boolean }> => {
      const res = await fetch("/api/discord/events");
      const { events, guildsCount } = res.ok ? await res.json() : { events: [], guildsCount: 0 };
      return { events: Array.isArray(events) ? events : [], on: guildsCount > 0 };
    },
    staleTime: 5 * 60_000,
  });
  const all = useMemo(() => [...(events ?? []).map((e) => fromLive(e)), ...(discord?.events ?? []).map((e) => fromDiscord(e)), ...trips(publicTeams), ...worldDays()], [events, discord, publicTeams]);
  /** Whether Telescope's Discord bot answers. When it does not, nobody is asked to add it. */
  return { all, discordOn: discord?.on ?? false };
}
