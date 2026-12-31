"use client";

import { useEffect, useState } from "react";
import Link from "next/link";
import { CalendarPlus, Radio } from "lucide-react";
import { Button, buttonVariants } from "@/components/ui/button";
import { StreamItem } from "@/components/community/stream-item";
import { CancelEvent, EventWindow } from "@/components/calendar/event-form";
import { TeamMark } from "@/components/mark";
import { OrgLink } from "@/components/organisation/org-link";
import { Player } from "@/components/player";
import { useConversation } from "@/hooks/use-forum";
import type { EventView } from "@/lib/forum/types";
import { clockTime } from "@/lib/happenings";
import { saveToCalendar } from "@/lib/ics";
import { phaseOf, until } from "@/lib/live";
import { findStory } from "@/lib/stories";

/** The time, looked at again every half minute, so a room opens by itself. */
export function useNow() {
  const [now, setNow] = useState(() => Date.now());
  useEffect(() => {
    const tick = setInterval(() => setNow(Date.now()), 30_000);
    return () => clearInterval(tick);
  }, []);
  return now;
}

/** One live event: the stream, and its questions beside it. Before it starts people can already ask, and afterwards it plays again. */
export function LiveRoom({ event, canHost, onChanged }: { event: EventView; canHost: boolean; onChanged: () => void }) {
  const phase = phaseOf(event, useNow());
  const { data: talk } = useConversation(event.threadId ?? undefined);
  const team = findStory(event.team ?? "");
  const [changing, setChanging] = useState(false);
  return (
    <section className="room" data-phase={phase} aria-labelledby="room">
      <div className="room-screen">
        {phase === "soon" || !event.streamUrl ? (
          <div className="room-wait">
            {phase === "soon" ? <p>Starts in <b>{until(event.startsAt)}</b></p> : <p><b>{phase === "live" ? "On now, in writing" : "It has ended"}</b></p>}
            <p>{phase === "soon" ? (event.streamUrl ? "The stream plays here. Leave a question now." : "It happens in the questions. Leave yours now.") : phase === "live" ? "Ask, and the answers come in as you read." : "The questions and answers stay here."}</p>
          </div>
        ) : (
          <Player key={event.streamUrl} url={event.streamUrl} title={event.title} />
        )}
        <div className="room-about">
          <p className="room-phase">
            <Radio aria-hidden="true" /> {phase === "live" ? "Live now" : phase === "soon" ? "Coming up" : "Watch it again"}
          </p>
          <h2 id="room">{event.title}</h2>
          <p className="room-who">
            {team && <OrgLink id={team.id} className="room-team"><TeamMark team={team} /> {team.by}</OrgLink>}
            {event.guest && <span>With {event.guest}</span>}
            <time dateTime={event.startsAt}>{clockTime(event.startsAt)}</time>
          </p>
          <p>{event.text}</p>
          <div className="story-actions">
            {phase === "soon" && (
              <Button type="button" onClick={() => saveToCalendar({ id: event.id, name: event.title, starts: event.startsAt, ends: event.endsAt, text: event.text, place: event.streamUrl ?? undefined })}>
                <CalendarPlus aria-hidden="true" /> Add to my calendar
              </Button>
            )}
            {canHost && <Button type="button" variant="plain" onClick={() => setChanging(true)}>Change it</Button>}
            {canHost && <CancelEvent id={event.id} onDone={onChanged} />}
          </div>
        </div>
      </div>
      <div className="room-talk">
        {talk ? <StreamItem item={talk.thread} posts={talk.posts} open /> : <Link href="/community" className={buttonVariants({ variant: "plain" })}>Talk about it in Community</Link>}
      </div>
      {changing && <EventWindow event={event} onClose={() => setChanging(false)} onDone={onChanged} />}
    </section>
  );
}
