"use client";

import { Suspense, useState } from "react";
import Link from "next/link";
import { useRouter, useSearchParams } from "next/navigation";
import { ArrowLeft, CalendarPlus, Plus } from "lucide-react";
import { Button, buttonVariants } from "@/components/ui/button";
import { AddDiscordServerDialog } from "@/components/add-discord-server-dialog";
import { EventWindow } from "@/components/calendar/event-form";
import { LiveRoom, useNow } from "@/components/calendar/live-room";
import { Month, wholeDay } from "@/components/calendar/month";
import { ShareVideo, Still, VideoCard, VideoRoom } from "@/components/calendar/videos";
import { Dialog, DialogContent, DialogDescription, DialogTitle } from "@/components/ui/dialog";
import { useConversation } from "@/hooks/use-forum";
import { useHappenings, useLiveEvents } from "@/hooks/use-happenings";
import { useVideos } from "@/hooks/use-videos";
import { useWorldSession } from "@/hooks/use-world";
import type { EventView } from "@/lib/forum/types";
import { clockTime, comingUp, onDay, when, type Happening } from "@/lib/happenings";
import { saveToCalendar } from "@/lib/ics";
import { onStage, phaseOf, until, videoIn } from "@/lib/live";
import { shortDate } from "@/lib/organisations";
import { findStory } from "@/lib/stories";
import { wordsBeside, type VideoView } from "@/lib/videos";

const MONTH = new Intl.DateTimeFormat("en-GB", { month: "short" });
const ALL = "All";
const NONE: never[] = [];

const timeOf = (h: Happening) =>
  h.onNow ? "On now" : h.kind === "event" ? clockTime(h.starts) : h.ends && h.ends !== h.starts ? `${shortDate(h.starts)} to ${shortDate(h.ends)}` : shortDate(h.starts);
const whoOf = (h: Happening) => (h.kind === "trip" ? `Run by ${h.by}` : h.by);
const hostsOf = (e: EventView) => [e.guest, findStory(e.team ?? "")?.by].filter(Boolean).join(", ");

/** What to watch, and when. An address with a video or an event in it opens that one; otherwise everything there is. */
export default function CalendarPage() {
  return (
    <div className="calendar-page">
      <h1 className="sr-only">Calendar</h1>
      <Suspense fallback={null}>
        <Calendar />
      </Suspense>
    </div>
  );
}

function Calendar() {
  const ask = useSearchParams();
  const [video, event] = [ask.get("video"), ask.get("event")];
  return video ? <WatchVideo key={video} id={video} /> : event ? <WatchEvent key={event} id={event} /> : <Browse />;
}

/* ── Watching one ─────────────────────────────────────── */

const Back = () => (
  <Link href="/calendar" className="calendar-back"><ArrowLeft aria-hidden /> Calendar</Link>
);

const Missing = ({ loading }: { loading: boolean }) => (loading ? <div className="home-waiting" aria-label="Loading"><span className="!h-80" /></div> : <p className="nothing">This one is not here any more.</p>);

function WatchVideo({ id }: { id: string }) {
  const { data: videos = NONE, isLoading } = useVideos();
  const listed = videos.find((v) => v.id === id);
  // An older one has left the list, but its link still works.
  const { data: talk, isLoading: asking } = useConversation(!listed && !isLoading && !id.startsWith("pick-") ? id : undefined);
  const url = talk?.thread.first && videoIn(talk.thread.first.comment);
  const older: VideoView | null = url ? { id, url, title: talk.thread.subject || wordsBeside(talk.thread.first!.comment) || "A video", by: null, board: talk.thread.board, threadId: id, replies: talk.thread.posts - 1 } : null;
  const video = listed ?? older;
  return (
    <>
      <Back />
      {video ? <VideoRoom video={video} /> : <Missing loading={isLoading || asking} />}
      <UpNext videos={videos.filter((v) => v.id !== id)} />
    </>
  );
}

function WatchEvent({ id }: { id: string }) {
  const { data: events, refetch, isLoading } = useLiveEvents();
  const { data: videos = NONE } = useVideos();
  const { me } = useWorldSession();
  const event = events?.find((e) => e.id === id);
  return (
    <>
      <Back />
      {event ? <LiveRoom event={event} canHost={!!me?.isAdmin || (!!event.team && event.team === me?.verifiedTeam)} onChanged={refetch} /> : <Missing loading={isLoading} />}
      <UpNext videos={videos} />
    </>
  );
}

const UpNext = ({ videos }: { videos: VideoView[] }) =>
  videos.length > 0 && (
    <section className="calendar-next" aria-labelledby="up-next">
      <h2 id="up-next">Watch next</h2>
      <div className="videos">
        {videos.slice(0, 4).map((v) => <VideoCard key={v.id} href={`/calendar?video=${v.id}`} url={v.url} title={v.title} note={v.by} replies={v.replies} />)}
      </div>
    </section>
  );

/* ── Everything there is ──────────────────────────────── */

function Browse() {
  const all = useHappenings();
  const { data: events = NONE, refetch } = useLiveEvents();
  const { data: videos = NONE, isLoading } = useVideos();
  const { me } = useWorldSession();
  const now = useNow();
  const router = useRouter();
  const [day, setDay] = useState<string | null>(null);
  const [topic, setTopic] = useState(ALL);
  const [open, setOpen] = useState<Happening | null>(null);
  const [adding, setAdding] = useState<"video" | "event" | "discord" | null>(null);

  const show = (h: Happening) => (h.room ? router.push(h.room) : setOpen(h));
  const stage = onStage(events, now);
  // A stream that has ended is one more thing to watch.
  const again = events.filter((e) => e.streamUrl && phaseOf(e, now) === "over").reverse();
  const topics = [ALL, ...Array.from(new Set(videos.map((v) => v.board.title)))];
  const shown = videos.filter((v) => topic === ALL || v.board.title === topic);
  const lead = !stage && topic === ALL ? shown[0] : undefined;
  const listed = day ? onDay(all, day) : comingUp(all).slice(0, 5);

  return (
    <div className="calendar">
      {(stage || lead) && (
        <div className="calendar-lead">
          {stage ? (
            <Lead
              href={`/calendar?event=${stage.id}`}
              url={stage.streamUrl}
              live={phaseOf(stage, now) === "live"}
              label={phaseOf(stage, now) === "live" ? "On now" : `Starts in ${until(stage.startsAt, now)}`}
              title={stage.title}
              by={hostsOf(stage)}
              button={phaseOf(stage, now) === "live" ? "Watch and ask" : "Leave a question"}
            />
          ) : (
            <Lead href={`/calendar?video=${lead!.id}`} url={lead!.url} label={lead!.board.title} title={lead!.title} by={lead!.by} button="Watch" />
          )}
        </div>
      )}

      <aside className="calendar-side">
        <Month all={all} day={day} onDay={setDay} />
        <section aria-labelledby="next" className="agenda">
          <h2 id="next">{day ? wholeDay.format(when(day)) : "Coming up"}</h2>
          {listed.length ? <Days list={listed} show={show} /> : <p className="fine">Nothing planned yet.</p>}
          {day && <Button type="button" variant="link" onClick={() => setDay(null)}>Show everything coming up</Button>}
          {(me?.isAdmin || me?.verifiedTeam) && <Button type="button" variant="plain" onClick={() => setAdding("event")}><Plus aria-hidden /> Add a live event</Button>}
          <Button type="button" variant="link" onClick={() => setAdding("discord")}>Show your Discord events here</Button>
        </section>
      </aside>

      <section className="calendar-videos" aria-labelledby="videos">
        <header>
          <h2 id="videos">Videos</h2>
          <Button type="button" variant={stage || lead ? "plain" : "sun"} onClick={() => setAdding("video")}><Plus aria-hidden /> Share a video</Button>
        </header>
        {topics.length > 2 && (
          <div className="kinds" role="group" aria-label="Topic">
            {topics.map((t) => <button key={t} type="button" aria-pressed={t === topic} onClick={() => setTopic(t)}>{t}</button>)}
          </div>
        )}
        {isLoading ? (
          <div className="videos home-waiting" aria-label="Loading"><span className="!h-44" /><span className="!h-44" /><span className="!h-44" /></div>
        ) : (
          <div className="videos">
            {topic === ALL && again.map((e) => <VideoCard key={e.id} href={`/calendar?event=${e.id}`} url={e.streamUrl} title={e.title} note={hostsOf(e) || "Telescope"} />)}
            {shown.filter((v) => v !== lead).map((v) => <VideoCard key={v.id} href={`/calendar?video=${v.id}`} url={v.url} title={v.title} note={v.by} replies={v.replies} />)}
          </div>
        )}
        {!isLoading && !videos.length && !again.length && <p className="nothing">Share the first one.</p>}
      </section>

      <Dialog open={!!open} onOpenChange={(o) => !o && setOpen(null)}>
        <DialogContent className="happening">
          {open && (
            <>
              <DialogTitle>{open.title}</DialogTitle>
              <p className="happening-when">
                {timeOf(open)}
                <br />
                {whoOf(open)}
                {open.place && <><br />{open.place}</>}
                {open.going && <><br />{open.going} going</>}
              </p>
              <DialogDescription className="happening-text">{open.text}</DialogDescription>
              <div className="story-actions">
                {open.talk && <Link href={open.talk} className={buttonVariants()}>Talk about it</Link>}
                {open.join && <a href={open.join} target="_blank" rel="noreferrer" className={buttonVariants({ variant: open.kind === "event" ? "sun" : "plain" })}>{open.kind === "event" ? "Join on Discord" : "Read more"}</a>}
                <Button
                  type="button"
                  variant="plain"
                  onClick={() => saveToCalendar({ id: open.id, name: open.title, starts: open.starts, ends: open.ends, text: open.text, place: open.place })}
                >
                  <CalendarPlus aria-hidden /> Add to my calendar
                </Button>
              </div>
            </>
          )}
        </DialogContent>
      </Dialog>

      {adding === "video" && <ShareVideo onClose={() => setAdding(null)} />}
      {adding === "event" && <EventWindow onClose={() => setAdding(null)} onDone={refetch} />}
      <AddDiscordServerDialog open={adding === "discord"} onOpenChange={(on: boolean) => setAdding(on ? "discord" : null)} />
    </div>
  );
}

const Lead = ({ href, url, live, label, title, by, button }: { href: string; url: string | null; live?: boolean; label: string; title: string; by: string | null; button: string }) => (
  <>
    <Link href={href} tabIndex={-1} aria-hidden="true"><Still url={url} live={live} /></Link>
    <div>
      <p>{label}</p>
      <h2>{title}</h2>
      {by && <p>{by}</p>}
      <Link href={href} className={buttonVariants()}>{button}</Link>
    </div>
  </>
);

const Days = ({ list, show }: { list: Happening[]; show: (h: Happening) => void }) => (
  <ul>
    {list.map((h) => (
      <li key={h.id}>
        <button type="button" data-kind={h.kind} data-live={h.onNow || undefined} onClick={() => show(h)}>
          <i aria-hidden><b>{when(h.starts).getDate()}</b>{MONTH.format(when(h.starts))}</i>
          <span>
            <b>{h.title}</b>
            <span>{timeOf(h)}</span>
            <span>{whoOf(h)}</span>
          </span>
        </button>
      </li>
    ))}
  </ul>
);
