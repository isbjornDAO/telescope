"use client";

import { useState } from "react";
import Image from "next/image";
import Link from "next/link";
import { CalendarPlus, ChevronLeft, ChevronRight, Plus } from "lucide-react";
import { Button, buttonVariants } from "@/components/ui/button";
import { AddDiscordServerDialog } from "@/components/add-discord-server-dialog";
import { PageHead } from "@/components/page-head";
import { Dialog, DialogContent, DialogDescription, DialogTitle } from "@/components/ui/dialog";
import { useHappenings } from "@/hooks/use-happenings";
import { comingUp, dayKey, onDay, when, type Happening } from "@/lib/happenings";
import { saveToCalendar } from "@/lib/ics";
import { shortDate } from "@/lib/organisations";

const DAYS = ["Mon", "Tue", "Wed", "Thu", "Fri", "Sat", "Sun"];
const monthName = new Intl.DateTimeFormat("en-GB", { month: "long", year: "numeric" });
const MONTH = new Intl.DateTimeFormat("en-GB", { month: "short" });
const clock = new Intl.DateTimeFormat("en-GB", { weekday: "short", day: "numeric", month: "short", hour: "numeric", minute: "2-digit" });
const wholeDay = new Intl.DateTimeFormat("en-GB", { weekday: "long", day: "numeric", month: "long" });

const timeOf = (h: Happening) =>
  h.onNow ? "On now" : h.kind === "trip" ? `${shortDate(h.starts)} to ${shortDate(h.ends ?? h.starts)}` : clock.format(when(h.starts));

/** Whole weeks, Monday first, that cover the month. */
function weeks(month: Date): Date[] {
  const [y, m] = [month.getFullYear(), month.getMonth()];
  const lead = (new Date(y, m, 1).getDay() + 6) % 7;
  const count = Math.ceil((lead + new Date(y, m + 1, 0).getDate()) / 7) * 7;
  return Array.from({ length: count }, (_, i) => new Date(y, m, 1 - lead + i));
}

export default function CalendarPage() {
  const all = useHappenings();
  const next = comingUp(all);
  const [month, setMonth] = useState(() => new Date());
  const [open, setOpen] = useState<Happening | null>(null);
  const [adding, setAdding] = useState(false);
  const today = dayKey(new Date());
  const turn = (by: number) => setMonth((m) => new Date(m.getFullYear(), m.getMonth() + by, 1));

  return (
    <div>
      <PageHead title="Calendar" line="Live events and trips you can join.">
        <Button type="button" onClick={() => setAdding(true)} variant="plain">
          <Plus aria-hidden /> Add your events
        </Button>
      </PageHead>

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
                    <button key={h.id} type="button" data-kind={h.kind} onClick={() => setOpen(h)} title={h.title}>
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
            <ul>
              {next.slice(0, 7).map((h, i) => (
                <li key={h.id} data-kind={h.kind}>
                  <button type="button" onClick={() => setOpen(h)}>
                    {h.kind === "trip" && h.picture ? <Image src={h.picture} alt="" width={800} height={500} sizes={i ? "64px" : "(min-width: 960px) 420px, 100vw"} priority={!i} /> : /* eslint-disable-next-line @next/next/no-img-element */
                    h.picture ? <img src={h.picture} alt="" /> : <i aria-hidden><b>{new Date(h.starts).getDate()}</b>{MONTH.format(new Date(h.starts))}</i>}
                    <span>
                      <span>{timeOf(h)}</span>
                      <b>{h.title}</b>
                      <span>{h.kind === "trip" ? `Run by ${h.by}` : h.by}</span>
                      {h.kind === "trip" && <em className={buttonVariants()}>See the trip</em>}
                    </span>
                  </button>
                </li>
              ))}
            </ul>
          ) : (
            <p className="fine">Nothing planned yet. Add your events and they show up here.</p>
          )}
        </section>
      </div>

      <Dialog open={!!open} onOpenChange={(o) => !o && setOpen(null)}>
        <DialogContent className="happening">
          {open && (
            <>
              {/* eslint-disable-next-line @next/next/no-img-element */}
              {open.kind === "trip" && open.picture && <img src={open.picture} alt="" className="happening-photo" />}
              <DialogTitle>{open.title}</DialogTitle>
              <p className="happening-when">
                {timeOf(open)}
                <br />
                {open.kind === "trip" ? "Run by" : "With"} {open.by}
                {open.place && <><br />{open.place}</>}
                {open.going && <><br />{open.going} going</>}
              </p>
              <DialogDescription className="happening-text">{open.text}</DialogDescription>
              <div className="story-actions">
                {open.talk && <Link href={open.talk} className={buttonVariants()}>Talk about it</Link>}
                {open.join && <a href={open.join} target="_blank" rel="noreferrer" className={buttonVariants()}>Join on Discord</a>}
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
