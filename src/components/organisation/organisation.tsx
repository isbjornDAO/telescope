"use client";

import { useEffect, useMemo, useState, type ComponentProps } from "react";
import { EventRows } from "@/components/profile/events";
import { Counts, Profile, type ProfileTab } from "@/components/profile/layout";
import { useLiveEvents } from "@/hooks/use-happenings";
import { useFollowers } from "@/lib/follow";
import { comingUp, trips } from "@/lib/happenings";
import { fromLive } from "@/lib/live";

/** Its live events and the trips that can still be joined. Both depend on the time, so nothing until the page is awake. */
function useEventsOf(id: string) {
  const { data = NONE } = useLiveEvents();
  const [awake, setAwake] = useState(false);
  useEffect(() => setAwake(true), []);
  return useMemo(
    () => (awake ? [...data.filter((e) => e.team === id).map((e) => fromLive(e)), ...comingUp(trips([id]))] : []),
    [awake, data, id]
  );
}
const NONE: never[] = [];

/** An organisation's page is drawn on the server. Only its Events tab waits for the calendar. */
export function Organisation({ id, tabs, ...page }: ComponentProps<typeof Profile> & { id: string; tabs: ProfileTab[] }) {
  const events = useEventsOf(id);
  const followers = useFollowers(id);
  return <Profile {...page} foot={<Counts of={[[followers, "follower", "followers"]]} />} tabs={events.length ? [...tabs, { id: "events", label: "Events", body: <EventRows events={events} /> }] : tabs} />;
}
