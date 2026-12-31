"use client";

import { useEffect, useMemo, useState, type ComponentProps } from "react";
import { EventRows } from "@/components/profile/events";
import { Profile, type ProfileTab } from "@/components/profile/layout";
import { useLiveEvents } from "@/hooks/use-happenings";
import { comingUp, trips } from "@/lib/happenings";
import { fromLive } from "@/lib/live";

/** Its live events and the trips that can still be joined. Both depend on the time, so nothing until the page is awake. */
function useEventsOf(id: string) {
  const { data = NONE } = useLiveEvents();
  const [awake, setAwake] = useState(false);
  useEffect(() => setAwake(true), []);
  return useMemo(
    () => (awake ? [...data.filter((e) => e.team === id).map((e) => fromLive(e)), ...comingUp(trips()).filter((t) => t.id.startsWith(`trip-${id}-`))] : []),
    [awake, data, id]
  );
}
const NONE: never[] = [];

/** An organisation's page is drawn on the server. Only its Events tab waits for the calendar. */
export function Organisation({ id, tabs, ...page }: ComponentProps<typeof Profile> & { id: string; tabs: ProfileTab[] }) {
  const events = useEventsOf(id);
  return <Profile {...page} tabs={events.length ? [...tabs, { id: "events", label: "Events", body: <EventRows events={events} /> }] : tabs} />;
}
