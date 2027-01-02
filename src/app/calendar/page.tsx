"use client";

import { Suspense, useRef, useState } from "react";
import Link from "next/link";
import { useSearchParams } from "next/navigation";
import { Bell, Plus } from "lucide-react";
import { Button, buttonVariants } from "@/components/ui/button";
import { AddDiscordServerDialog } from "@/components/add-discord-server-dialog";
import { Day, longDay, save } from "@/components/calendar/days";
import { EventWindow } from "@/components/calendar/event-form";
import { Room, useNow } from "@/components/calendar/live-room";
import { Month } from "@/components/calendar/month";
import { Still } from "@/components/calendar/videos";
import { PhotoCredit } from "@/components/stories/story-photo";
import { Dialog, DialogContent, DialogDescription, DialogTitle } from "@/components/ui/dialog";
import { useConversation } from "@/hooks/use-forum";
import { useHappenings, useLiveEvents } from "@/hooks/use-happenings";
import { useVideos } from "@/hooks/use-videos";
import { useWorldSession } from "@/hooks/use-world";
import { clockTime, dayByDay, dayKey, type Happening } from "@/lib/happenings";
import { onStage } from "@/lib/live";
import { shortDate } from "@/lib/organisations";
import { SIGHTINGS } from "@/lib/sightings";
import { glide } from "@/lib/utils";
import { channelOf, videoIn, watchEvent, type Watch } from "@/lib/videos";

const NONE: never[] = [];
/** Days before "Show more". */
const FEW = 5;

/** Events, day by day, with the month on the left. A live one opens on top with everyone talking beside it. Links to a video somebody shared still open here. */
export default function CalendarPage() {
  return (
    <>
      <h1 className="sr-only">Events</h1>
      <Suspense fallback={<Waiting />}>
        <Calendar />
      </Suspense>
    </>
  );
}

const Waiting = () => (
  <div className="calendar" aria-label="Loading">
    <div className="calendar-today home-waiting"><span /><span /><span /></div>
    <div className="calendar-side home-waiting"><span /></div>
  </div>
);

/** The video in the page's address. One too old for the list still opens from its link. */
function useAsked(videos: Watch[], loading: boolean): Watch | undefined {
  const id = useSearchParams().get("video");
  const listed = videos.find((v) => v.id === id);
  const { data: talk } = useConversation(id && !listed && !loading && !id.startsWith("pick-") ? id : undefined);
  if (listed || !talk?.thread.first) return listed;
  const { thread } = talk;
  const video = videoIn(thread.first!.comment);
  return video ? { id: thread.id, channel: channelOf(thread.board.name), url: video.url, title: thread.subject || video.words || "A video", by: null, threadId: thread.id, replies: thread.posts - 1, at: null } : undefined;
}

function Calendar() {
  const { all, discordOn } = useHappenings();
  const { data: events = NONE, isLoading: asking, change } = useLiveEvents();
  const { videos, isLoading } = useVideos();
  const { me } = useWorldSession();
  const now = useNow();
  const today = dayKey(new Date(now));
  const askedVideo = useAsked(videos, isLoading);
  const askedEvent = useSearchParams().get("event");
  const top = useRef<HTMLDivElement>(null);
  const days = useRef<HTMLDivElement>(null);
  /** The last one somebody pressed play on, so it plays at once. */
  const [started, setStarted] = useState<string>();
  const [day, setDay] = useState<string>();
  const [off, setOff] = useState<Happening["kind"][]>([]);
  const [more, setMore] = useState(false);
  const [open, setOpen] = useState<Happening | null>(null);
  const [adding, setAdding] = useState<"event" | "discord" | null>(null);

  if (asking || isLoading) return <Waiting />;

  const event = events.find((e) => e.id === askedEvent) ?? (askedVideo ? undefined : onStage(events, now));
  const watch = event ? watchEvent(event) : askedVideo;

  const play = (w: Watch) => {
    window.history.pushState(null, "", `/calendar?${w.event ? "event" : "video"}=${w.id}`);
    setStarted(w.id);
    top.current?.scrollIntoView({ behavior: glide(), block: "start" });
  };
  const show = (h: Happening) => {
    const live = events.find((e) => e.id === h.id);
    return live ? play(watchEvent(live)) : setOpen(h);
  };
  const go = (to: string) => {
    setDay(to === today ? undefined : to);
    setMore(false);
    (to === today ? top : days).current?.scrollIntoView({ behavior: glide(), block: "start" });
  };

  const shown = all.filter((h) => !off.includes(h.kind));
  const list = dayByDay(shown, day ?? today, now);
  const todays = list.find((d) => d.day === today);
  const rest = list.filter((d) => d !== todays);
  const again = shown.filter((h) => h.over && h.stream).slice(-4).reverse();

  return (
    <div className="calendar">
      <div className="calendar-today" ref={top}>
        {watch && <Room watch={watch} now={now} start={started === watch.id} onPlay={() => setStarted(watch.id)} onChange={change} />}
        {todays && <Day id="also" title="Today" list={todays.list} onOpen={show} />}
      </div>

      <aside className="calendar-side">
        <Month all={shown} day={day ?? today} today={today} onDay={go} off={off} onOff={(kind) => setOff(off.includes(kind) ? off.filter((k) => k !== kind) : [...off, kind])} />
        {(me?.isAdmin || me?.verifiedTeam) && <Button type="button" variant="plain" onClick={() => setAdding("event")}><Plus aria-hidden="true" /> Add a live event</Button>}
      </aside>

      <div className="calendar-days" ref={days}>
        {(more ? rest : rest.slice(0, FEW)).map((d) => <Day key={d.day} id={`day-${d.day}`} title={longDay(d.day, today)} list={d.list} onOpen={show} />)}
        {!more && rest.length > FEW && <Button type="button" variant="plain" onClick={() => setMore(true)}>Show more days</Button>}
        {again.length > 0 && <Day id="again" title="Watch again" list={again} onOpen={show} />}
        {discordOn && <Button type="button" variant="link" onClick={() => setAdding("discord")}>Show your Discord events here</Button>}
        <p className="photo-credit">Satellite photos contain modified Copernicus Sentinel data.</p>
      </div>

      <Dialog open={!!open} onOpenChange={(on) => !on && setOpen(null)}>
        <DialogContent className="happening happening-photo">
          {open && (
            <>
              {(open.stream || open.photo) && <Still url={open.stream} photo={open.photo} large />}
              <DialogTitle>{open.title}</DialogTitle>
              <p className="happening-when">
                {open.onNow ? "On now" : open.kind === "event" ? clockTime(open.starts) : open.ends && open.ends !== open.starts ? `${shortDate(open.starts)} to ${shortDate(open.ends)}` : shortDate(open.starts)}
                <br />
                {open.kind === "trip" ? `Run by ${open.by}` : open.by}
                {open.place && <><br />{open.place}</>}
                {open.going && <><br />{open.going} going</>}
              </p>
              <DialogDescription className="happening-text">{open.text}</DialogDescription>
              <div className="story-actions">
                {open.talk && <Link href={open.talk} className={buttonVariants()}>Talk about it</Link>}
                {open.join && <a href={open.join} target="_blank" rel="noreferrer" className={buttonVariants({ variant: open.kind === "event" ? "sun" : "plain" })}>{open.kind === "event" ? "Join on Discord" : "Read more"}</a>}
                <Button type="button" variant="plain" onClick={() => save(open)}><Bell aria-hidden="true" /> Remind me</Button>
              </div>
              {open.photo && !open.stream && SIGHTINGS[open.photo] && <PhotoCredit story={{ id: open.photo }} />}
            </>
          )}
        </DialogContent>
      </Dialog>

      {adding === "event" && <EventWindow onClose={() => setAdding(null)} onDone={(saved) => { change(saved.id, saved); play(watchEvent(saved)); }} />}
      <AddDiscordServerDialog open={adding === "discord"} onOpenChange={(on: boolean) => setAdding(on ? "discord" : null)} />
    </div>
  );
}
