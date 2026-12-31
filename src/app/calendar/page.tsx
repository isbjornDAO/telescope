"use client";

import { Suspense, useState } from "react";
import Link from "next/link";
import { useRouter, useSearchParams } from "next/navigation";
import { CalendarPlus, ChevronLeft, ChevronRight, Radio } from "lucide-react";
import { Button, buttonVariants } from "@/components/ui/button";
import { AddDiscordServerDialog } from "@/components/add-discord-server-dialog";
import { EventWindow } from "@/components/calendar/event-form";
import { LiveRoom, useNow } from "@/components/calendar/live-room";
import { Dialog, DialogContent, DialogDescription, DialogTitle } from "@/components/ui/dialog";
import { useHappenings, useLiveEvents } from "@/hooks/use-happenings";
import { useWorldSession } from "@/hooks/use-world";
import { clockTime, comingUp, dayKey, onDay, when, type Happening } from "@/lib/happenings";
import { saveToCalendar } from "@/lib/ics";
import { onStage } from "@/lib/live";
import { shortDate } from "@/lib/organisations";

const DAYS = ["Mon", "Tue", "Wed", "Thu", "Fri", "Sat", "Sun"];
const monthName = new Intl.DateTimeFormat("en-GB", { month: "long", year: "numeric" });
const MONTH = new Intl.DateTimeFormat("en-GB", { month: "short" });
const wholeDay = new Intl.DateTimeFormat("en-GB", { weekday: "long", day: "numeric", month: "long" });

const timeOf = (h: Happening) =>
  h.onNow ? "On now" : h.kind === "event" ? clockTime(h.starts) : h.ends && h.ends !== h.starts ? `${shortDate(h.starts)} to ${shortDate(h.ends)}` : shortDate(h.starts);
const whoOf = (h: Happening) => (h.kind === "trip" ? `Run by ${h.by}` : h.by);

/** Whole weeks, Monday first, that cover the month. */
function weeks(month: Date): Date[] {
  const [y, m] = [month.getFullYear(), month.getMonth()];
  const lead = (new Date(y, m, 1).getDay() + 6) % 7;
  const count = Math.ceil((lead + new Date(y, m + 1, 0).getDate()) / 7) * 7;
  return Array.from({ length: count }, (_, i) => new Date(y, m, 1 - lead + i));
}

/** The event somebody opened, or the one that is on. Otherwise how this works, in a line. */
function Stage() {
  const { data: events = [], refetch } = useLiveEvents();
  const { me } = useWorldSession();
  const asked = useSearchParams().get("event");
  const now = useNow();
  const [adding, setAdding] = useState(false);
  const event = events.find((e) => e.id === asked) ?? onStage(events, now);
  const host = !!(me?.isAdmin || me?.verifiedTeam);
  return (
    <>
      {event ? (
        <LiveRoom key={event.id} event={event} canHost={!!me?.isAdmin || (!!event.team && event.team === me?.verifiedTeam)} onChanged={refetch} />
      ) : (
        <section className="stage" aria-labelledby="stage">
          <Radio aria-hidden />
          <div>
            <h2 id="stage">Live events play here</h2>
            <p>Watch the stream and ask your questions beside it. Nothing is live right now.</p>
          </div>
          {!host && <Link href="/community" className={buttonVariants()}>Say who you want to hear from</Link>}
        </section>
      )}
      {host && (
        <p className="stage-tools">
          <Button type="button" variant={event ? "plain" : "sun"} onClick={() => setAdding(true)}>Add a live event</Button>
        </p>
      )}
      {adding && <EventWindow onClose={() => setAdding(false)} onDone={refetch} />}
    </>
  );
}

export default function CalendarPage() {
  const all = useHappenings();
  const next = comingUp(all);
  const before = all.filter((h) => h.over).slice(-4).reverse();
  const router = useRouter();
  const [month, setMonth] = useState(() => new Date());
  const [open, setOpen] = useState<Happening | null>(null);
  const [adding, setAdding] = useState(false);
  const today = dayKey(new Date());
  const turn = (by: number) => setMonth((m) => new Date(m.getFullYear(), m.getMonth() + by, 1));
  const show = (h: Happening) => (h.room ? router.push(h.room) : setOpen(h));

  return (
    <div className="calendar-page">
      <h1 className="sr-only">Calendar</h1>
      <Suspense fallback={null}>
        <Stage />
      </Suspense>

      <div className="calendar">
        <section aria-labelledby="month" className="month">
          <header>
            <h2 id="month" aria-live="polite">{monthName.format(month)}</h2>
            <Button type="button" variant="quiet" onClick={() => setMonth(new Date())}>Today</Button>
            <Button type="button" variant="quiet" aria-label="Month before" onClick={() => turn(-1)}><ChevronLeft aria-hidden /></Button>
            <Button type="button" variant="quiet" aria-label="Month after" onClick={() => turn(1)}><ChevronRight aria-hidden /></Button>
          </header>
          <ol className="month-names" aria-hidden>
            {DAYS.map((d) => <li key={d}>{d}</li>)}
          </ol>
          <ol className="month-days">
            {weeks(month).map((date) => {
              const day = dayKey(date);
              const on = onDay(all, day);
              return (
                <li key={day} data-out={date.getMonth() !== month.getMonth() || undefined} aria-current={day === today ? "date" : undefined}>
                  <time dateTime={day} aria-label={wholeDay.format(date)}>{date.getDate()}</time>
                  {on.slice(0, 2).map((h) => (
                    <button key={h.id} type="button" data-kind={h.kind} data-over={h.over} onClick={() => show(h)} title={h.title}>
                      <span>{h.title}</span>
                    </button>
                  ))}
                  {on.length > 2 && <small>{on.length - 2} more</small>}
                </li>
              );
            })}
          </ol>
        </section>

        <section aria-labelledby="next" className="agenda">
          <h2 id="next">Coming up</h2>
          {next.length ? (
            <Days list={next.slice(0, 9)} show={show} />
          ) : (
            <p className="fine">Nothing planned yet.</p>
          )}
          {before.length > 0 && (
            <>
              <h2>Watch again</h2>
              <Days list={before} show={show} />
            </>
          )}
          <Button type="button" variant="link" onClick={() => setAdding(true)}>Show your Discord events here</Button>
        </section>
      </div>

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

      <AddDiscordServerDialog open={adding} onOpenChange={setAdding} />
    </div>
  );
}

const Days = ({ list, show }: { list: Happening[]; show: (h: Happening) => void }) => (
  <ul>
    {list.map((h) => (
      <li key={h.id}>
        <button type="button" data-kind={h.kind} data-live={h.onNow} onClick={() => show(h)}>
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
