"use client";

import { Bell } from "lucide-react";
import { Still } from "@/components/calendar/videos";
import { Button } from "@/components/ui/button";
import { when, type Happening } from "@/lib/happenings";
import { saveToCalendar } from "@/lib/ics";

const DAY = 86_400_000;
const CLOCK = new Intl.DateTimeFormat("en-GB", { hour: "2-digit", minute: "2-digit" });
const MONTH = new Intl.DateTimeFormat("en-GB", { month: "short" });
const SHORT = new Intl.DateTimeFormat("en-GB", { day: "numeric", month: "short" });
const LONG = new Intl.DateTimeFormat("en-GB", { weekday: "long", day: "numeric", month: "long" });

/** "Sunday 31 January", with the year once it is far away. */
export const longDay = (day: string, today: string) => `${LONG.format(when(day)).replace(",", "")}${when(day).getTime() - when(today).getTime() > 300 * DAY ? ` ${day.slice(0, 4)}` : ""}`;
export const save = (h: Happening) => saveToCalendar({ id: h.id, name: h.title, starts: h.starts, ends: h.ends, text: h.text, place: h.place });

/** Two short lines: the hour and how long, how many days, or the date it was. */
function timeOf(h: Happening): [string, string] {
  const [from, to] = [when(h.starts), when(h.ends ?? h.starts)];
  if (h.over) return [String(from.getDate()), MONTH.format(from)];
  if (h.onNow) return ["On", "now"];
  const minutes = Math.round((to.getTime() - from.getTime()) / 60_000);
  if (h.kind === "event") return [CLOCK.format(from), minutes === 60 ? "1 hour" : minutes % 60 ? `${minutes} min` : minutes ? `${minutes / 60} hours` : ""];
  const days = Math.round(minutes / 1440) + 1;
  return days > 1 ? [String(days), "days"] : ["All", "day"];
}

interface Props { title: string; id: string; list: Happening[]; onOpen: (h: Happening) => void }

/** One day, and what is on. */
export function Day({ title, id, list, onOpen }: Props) {
  return (
    <section className="agenda" aria-labelledby={id}>
      <h2 id={id}>{title}</h2>
      <ul>{list.map((h) => <Row key={h.id} h={h} onOpen={onOpen} />)}</ul>
    </section>
  );
}

function Row({ h, onOpen }: { h: Happening; onOpen: (h: Happening) => void }) {
  const [big, small] = timeOf(h);
  const runs = h.kind !== "event" && h.ends && h.ends !== h.starts && `until ${SHORT.format(when(h.ends))}`;
  return (
    <li data-kind={h.kind} data-live={h.onNow || undefined}>
      <i><b>{big}</b> {small}</i>
      <p>
        <button type="button" onClick={() => onOpen(h)}>{h.title}</button>
        <span>{[h.by, runs].filter(Boolean).join(", ")}</span>
      </p>
      {h.onNow && h.room ? (
        <Button type="button" onClick={() => onOpen(h)}>Watch</Button>
      ) : (
        !h.over && <Button type="button" variant="plain" size="sm" title="Puts it in your own calendar" aria-label={`Remind me: ${h.title}`} onClick={() => save(h)}><Bell aria-hidden="true" /> Remind me</Button>
      )}
      {(h.stream || h.photo) && <Still url={h.stream} photo={h.photo} play={!!h.stream && (h.over || h.onNow)} />}
    </li>
  );
}
