/* eslint-disable @next/next/no-img-element */
"use client";

import { useEffect, useState } from "react";
import Image from "next/image";
import { Bell, Play, Radio } from "lucide-react";
import { Button } from "@/components/ui/button";
import { StreamItem } from "@/components/community/stream-item";
import { CancelEvent, EventWindow } from "@/components/calendar/event-form";
import { LiveChat } from "@/components/calendar/live-chat";
import { TeamMark } from "@/components/mark";
import { OrgLink } from "@/components/organisation/org-link";
import { Player } from "@/components/player";
import { SocialIcon } from "@/components/social-links";
import { useConversation } from "@/hooks/use-forum";
import { useWorldSession } from "@/hooks/use-world";
import { clockThere, frameOf, pictureOf, skyWords, type Cam } from "@/lib/cams";
import type { EventView } from "@/lib/forum/types";
import { clockTime } from "@/lib/happenings";
import { saveToCalendar } from "@/lib/ics";
import { phaseOf, until, type Phase } from "@/lib/live";
import { satUrl } from "@/lib/sightings";
import { findStory } from "@/lib/stories";
import { channelTitle, type Watch } from "@/lib/videos";

/** The time, looked at again every half minute, so a room opens by itself. */
export function useNow() {
  const [now, setNow] = useState(() => Date.now());
  useEffect(() => {
    const tick = setInterval(() => setNow(Date.now()), 30_000);
    return () => clearInterval(tick);
  }, []);
  return now;
}

interface Props {
  watch: Watch;
  now: number;
  /** They pressed play on this one, here or in the guide. */
  start: boolean;
  onPlay: () => void;
  onChange: (id: string, event?: EventView) => void;
}

/** The screen: a live channel, a live event or a film, with everyone talking under it. At a live event they talk beside it. */
export function Room({ watch, now, start, onPlay, onChange }: Props) {
  const { event, cam } = watch;
  const phase = event && phaseOf(event, now);
  return (
    <section className="room" data-phase={phase} aria-labelledby="room">
      <div className="room-screen">
        {event && (phase === "soon" || !event.streamUrl) ? (
          <Wait event={event} phase={phase!} now={now} />
        ) : cam ? (
          <div onClickCapture={onPlay}><CamScreen key={`${cam.id} ${start}`} cam={cam} start={start} now={now} /></div>
        ) : (
          <div onClickCapture={onPlay}><Player key={`${watch.id} ${start}`} url={watch.url!} title={watch.title} start={start} /></div>
        )}
        {event ? (
          <AboutEvent event={event} phase={phase!} onChange={onChange} />
        ) : cam ? (
          <div className="room-about">
            <h3 id="room">{cam.name}</h3>
            <p className="room-who">
              <span>{cam.place}</span>
              <span>{[clockThere(cam, now), skyWords(cam, now).toLowerCase()].filter(Boolean).join(", ")}</span>
              <a href={cam.source} target="_blank" rel="noopener noreferrer">{cam.by}</a>
            </p>
          </div>
        ) : (
          <div className="room-about">
            <h3 id="room">{watch.title}</h3>
            <p className="room-who">{[watch.by, channelTitle(watch.channel)].filter(Boolean).join(" · ")}</p>
          </div>
        )}
      </div>
      <Talk watch={watch} live={phase === "live"} />
    </section>
  );
}

/**
 * A live channel on the screen. Its picture comes through Telescope, and the camera's own site is asked for nothing
 * until somebody presses play, here or on its line in the guide. The frame follows the same rules as the one in
 * `player.tsx`: the other site runs in it and can touch nothing on this page.
 */
function CamScreen({ cam, start, now }: { cam: Cam; start: boolean; now: number }) {
  const [on, setOn] = useState(start);
  const [failed, setFailed] = useState(false);
  const frame = frameOf(cam);
  const title = `${cam.name}, live from ${cam.by}`;
  // A picture that is made again every ten minutes is Telescope's own to show, so it needs no press.
  if (!frame) return <div className="player room-picture">{!failed && <img src={pictureOf(cam, true, now)} alt={`${cam.name}, as it looks now`} onError={() => setFailed(true)} />}</div>;
  if (!on)
    return (
      <button type="button" className="player" data-film="" aria-label={`Play ${title}`} onClick={() => setOn(true)}>
        {!failed && <img src={pictureOf(cam, true)} alt="" onError={() => setFailed(true)} />}
        <Play aria-hidden="true" />
        {!cam.frame && <span><SocialIcon place="youtube" /> YouTube</span>}
      </button>
    );
  const inside = (
    <iframe
      className="player"
      src={frame}
      title={title}
      allow="autoplay; encrypted-media; picture-in-picture; fullscreen"
      allowFullScreen
      referrerPolicy="strict-origin-when-cross-origin"
      sandbox="allow-scripts allow-same-origin allow-popups allow-popups-to-escape-sandbox allow-presentation"
    />
  );
  // The owner's own frame carries their name under the picture, which is what they ask for in return.
  return cam.frame ? <div className="room-frame">{inside}</div> : inside;
}

/** Before a live event starts, and for one that happens in writing. */
function Wait({ event, phase, now }: { event: EventView; phase: Phase; now: number }) {
  return (
    <div className="room-wait">
      {event.team && <Image src={satUrl(event.team)} alt="" fill sizes="(max-width: 767px) 100vw, 600px" unoptimized />}
      <p>{phase === "soon" ? <>Starts in <b>{until(event.startsAt, now)}</b></> : <b>{phase === "live" ? "On now, in writing" : "It has ended"}</b>}</p>
      <p>{phase === "soon" ? (event.streamUrl ? "It plays here. Leave a question now." : "It happens in the questions. Leave yours now.") : phase === "live" ? "Ask, and the answers come in as you read." : "The questions and answers stay here."}</p>
    </div>
  );
}

function AboutEvent({ event, phase, onChange }: { event: EventView; phase: Phase; onChange: Props["onChange"] }) {
  const { me } = useWorldSession();
  const [changing, setChanging] = useState(false);
  const team = findStory(event.team ?? "");
  const canHost = !!me?.isAdmin || (!!event.team && event.team === me?.verifiedTeam);
  return (
    <div className="room-about">
      <p className="room-phase"><Radio aria-hidden="true" /> {phase === "live" ? "Live now" : phase === "soon" ? "Coming up" : "Watch it again"}</p>
      <h3 id="room">{event.title}</h3>
      <p className="room-who">
        {team && <OrgLink id={team.id} className="room-team"><TeamMark team={team} /> {team.by}</OrgLink>}
        {event.guest && <span>With {event.guest}</span>}
        <time dateTime={event.startsAt}>{clockTime(event.startsAt)}</time>
      </p>
      <p>{event.text}</p>
      <div className="story-actions">
        {phase === "soon" && (
          <Button type="button" onClick={() => saveToCalendar({ id: event.id, name: event.title, starts: event.startsAt, ends: event.endsAt, text: event.text, place: event.streamUrl ?? undefined })}>
            <Bell aria-hidden="true" /> Remind me
          </Button>
        )}
        {canHost && <Button type="button" variant="plain" onClick={() => setChanging(true)}>Change it</Button>}
        {canHost && <CancelEvent id={event.id} onDone={() => onChange(event.id)} />}
      </div>
      {changing && <EventWindow event={event} onClose={() => setChanging(false)} onDone={(changed) => onChange(changed.id, changed)} />}
    </div>
  );
}

type Side = "chat" | "talk";

/**
 * Everyone watching in one live chat, the same one for every live channel. An event also has its questions, and a
 * video somebody shared has its replies: those are ordinary Community conversations, so they stay. Before an event
 * starts the questions come first.
 */
function Talk({ watch: { id, event, threadId, replies }, live }: { watch: Watch; live: boolean }) {
  const [picked, setPicked] = useState<{ id: string; side: Side }>();
  const side = !threadId ? "chat" : picked?.id === id ? picked.side : event && !(live && event.streamUrl) ? "talk" : "chat";
  return (
    <div className="room-talk">
      {threadId && (
        <div className="kinds" role="group" aria-label="With the video">
          <button type="button" aria-pressed={side === "chat"} onClick={() => setPicked({ id, side: "chat" })}>Live chat</button>
          <button type="button" aria-pressed={side === "talk"} onClick={() => setPicked({ id, side: "talk" })}>{event ? "Questions" : "Replies"} {replies > 0 && <span>{replies}</span>}</button>
        </div>
      )}
      {side === "chat" ? <LiveChat room={event ? `event:${event.id}` : "guide"} title={!threadId} /> : <Conversation key={threadId} id={threadId!} />}
    </div>
  );
}

function Conversation({ id }: { id: string }) {
  const { data: talk, isError } = useConversation(id);
  return <div className="room-words" tabIndex={0} role="group" aria-label="Conversation">{talk ? <StreamItem item={talk.thread} posts={talk.posts} open /> : <p className="room-quiet">{isError ? "It did not load. Try again in a moment." : "Loading"}</p>}</div>;
}
