"use client";

import Image from "next/image";
import Link from "next/link";
import { ArrowUpRight, Bell, CalendarDays, MapPin, MessageCircle, Play, Ticket, UsersRound, Video } from "lucide-react";
import { Button, buttonVariants } from "@/components/ui/button";
import { clockTime, when, type Happening } from "@/lib/happenings";
import { saveToCalendar } from "@/lib/ics";
import { SIGHTINGS, satUrl, sightingDate } from "@/lib/sightings";
import { pictureOf } from "@/lib/videos";

const MONTH = new Intl.DateTimeFormat("en-GB", { month: "short" });
const DAY = new Intl.DateTimeFormat("en-GB", { weekday: "short", day: "numeric", month: "short" });

/** "Tue 12 Jan" or "Mon 1 Feb to Thu 4 Feb", with the year once it is another one. */
function dates(h: Happening): string {
  if (h.kind === "event") return clockTime(h.starts);
  const [from, to] = [when(h.starts), when(h.ends ?? h.starts)];
  const year = to.getFullYear() === new Date().getFullYear() ? "" : ` ${to.getFullYear()}`;
  return (+from === +to ? DAY.format(from) : `${DAY.format(from)} to ${DAY.format(to)}`).replace(/,/g, "") + year;
}

/** When, where, who and what it costs. A fact nobody has given yet is left out. */
export function EventFacts({ h }: { h: Happening }) {
  const where = h.place ? `${h.place}${h.online ? ", and online" : ""}` : h.online ? "Online" : null;
  return (
    <ul className="event-facts">
      <li><CalendarDays aria-hidden="true" /> <b>{[dates(h), h.hours].filter(Boolean).join(", ")}</b></li>
      {where && <li>{h.place ? <MapPin aria-hidden="true" /> : <Video aria-hidden="true" />} {where}</li>}
      <li><UsersRound aria-hidden="true" /> {h.by}{h.going ? `, ${h.going} going` : ""}</li>
      {h.cost && <li><Ticket aria-hidden="true" /> {h.cost}</li>}
    </ul>
  );
}

/** A photo of the place or the people, else the same place from above. Always with who took it and when. */
export function EventPicture({ h, wide }: { h: Happening; /** Across the whole card. */ wide?: boolean }) {
  const { picture, photo } = h;
  const still = h.stream ? pictureOf(h.stream) : null;
  const sat = !picture && !still && photo ? SIGHTINGS[photo] : undefined;
  const src = picture?.src ?? still ?? (sat && satUrl(photo!));
  if (!src) return null;
  return (
    <figure className="event-picture" data-face={picture?.face || undefined}>
      <span>
        <Image src={src} alt={picture?.what ?? ""} fill unoptimized={Boolean(still)} sizes={wide ? "(max-width: 767px) 100vw, 600px" : "(max-width: 639px) 100vw, 240px"} />
      </span>
      {picture && (
        <figcaption>
          {picture.what}, {picture.taken}. Photo: <a href={picture.page} target="_blank" rel="noopener noreferrer">{picture.by}, {picture.licence}</a>
        </figcaption>
      )}
      {sat && <figcaption>{sat.what}, {sightingDate(sat)}. Contains modified Copernicus Sentinel data.</figcaption>}
    </figure>
  );
}

/** One thing coming up. `picked` is the one somebody came for. */
export function EventCard({ h, picked }: { h: Happening; picked?: boolean }) {
  const starts = when(h.starts);
  return (
    <article className="event" id={eventAnchor(h)} data-kind={h.kind} data-picked={picked || undefined}>
      <time className="event-day" dateTime={h.starts}>
        <small>{h.onNow ? "On" : MONTH.format(starts)}</small>
        {h.onNow ? "now" : starts.getDate()}
      </time>
      <div className="event-words">
        <h3>{h.title}</h3>
        {h.text && <p>{h.text}</p>}
        <EventFacts h={h} />
        <div className="event-acts">
          {h.room ? (
            <Link href={h.room} className={buttonVariants({ size: "sm" })}><Play aria-hidden="true" /> {h.onNow ? "Watch" : "See it"}</Link>
          ) : (
            h.join && <a href={h.join} target="_blank" rel="noopener noreferrer" className={buttonVariants({ variant: "plain", size: "sm" })}>{h.kind === "trip" ? "Book with them" : "Their page"} <ArrowUpRight aria-hidden="true" /></a>
          )}
          <Button type="button" variant="plain" size="sm" title="Puts it in your own calendar" onClick={() => saveToCalendar({ id: h.id, name: h.title, starts: h.starts, ends: h.ends, text: h.text, place: h.place })}><Bell aria-hidden="true" /> Remind me</Button>
          {h.talk && !h.room && <Link href={h.talk} className={buttonVariants({ variant: "quiet" })}><MessageCircle aria-hidden="true" /> Talk</Link>}
        </div>
      </div>
      <EventPicture h={h} />
    </article>
  );
}

/** Where one event stands on the page, for links to it. */
export const eventAnchor = (h: Pick<Happening, "id">) => h.id.replace(/[^\w-]+/g, "-");
