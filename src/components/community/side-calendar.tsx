"use client";

import { useEffect, useState } from "react";
import Image from "next/image";
import Link from "next/link";
import { ChevronRight, Globe, Radio, Ship } from "lucide-react";
import { eventAnchor } from "@/components/community/event-card";
import { useHappenings } from "@/hooks/use-happenings";
import { clockTime, comingUp, dayKey, onDay, when, type Happening } from "@/lib/happenings";
import { until } from "@/lib/live";
import { satThumb } from "@/lib/sightings";

const FEW = 3;
const ICONS = { event: Radio, trip: Ship, day: Globe };
const long = (d: Date) => d.toLocaleDateString("en-GB", { weekday: "long", day: "numeric", month: "long" });

/** Today, the week ahead and what is on next. Tap a day to see only that day. */
export function SideCalendar() {
  const { all } = useHappenings();
  // Known only in the visitor's own time zone, so it is filled in there.
  const [today, setToday] = useState<Date>();
  const [picked, setPicked] = useState<string | null>(null);
  useEffect(() => setToday(new Date()), []);
  const week = today && Array.from({ length: 7 }, (_, i) => new Date(today.getFullYear(), today.getMonth(), today.getDate() + i));
  const rows = !today ? [] : picked ? onDay(all, picked) : comingUp(all).slice(0, FEW);
  return (
    <section className="side-calendar" aria-label="Events">
      <Link href="/community?view=events" className="side-today">
        <i aria-hidden="true"><small>{today?.toLocaleDateString("en-GB", { month: "short" }) ?? "\u00a0"}</small>{today?.getDate() ?? "\u00a0"}</i>
        <b>{today?.toLocaleDateString("en-GB", { weekday: "long" }) ?? "\u00a0"}</b>
        <span>All events <ChevronRight aria-hidden="true" /></span>
      </Link>
      <div className="side-week">
        {(week ?? Array.from({ length: 7 }, () => null)).map((d, i) => {
          const key = d ? dayKey(d) : String(i);
          const on = d ? onDay(all, key) : [];
          return (
            <button key={key} type="button" disabled={!d} aria-pressed={picked === key} aria-label={d ? `${long(d)}, ${on.length || "nothing"} on` : undefined} onClick={() => setPicked(picked === key ? null : key)}>
              <small>{d?.toLocaleDateString("en-GB", { weekday: "narrow" }) ?? "\u00a0"}</small>
              <b>{d?.getDate() ?? "\u00a0"}</b>
              <i data-kind={on[0]?.kind} />
            </button>
          );
        })}
      </div>
      <ul>
        {rows.map((h) => <Row key={h.id} h={h} />)}
        {today && !rows.length && <li className="side-none">Nothing on this day.</li>}
      </ul>
    </section>
  );
}

function Row({ h }: { h: Happening }) {
  const Icon = ICONS[h.kind];
  const src = h.picture?.src ?? (h.photo && satThumb(h.photo));
  const starts = when(h.starts);
  const days = Math.round((starts.getTime() - Date.now()) / 86_400_000);
  const time = h.onNow ? "On now" : h.kind === "event" ? clockTime(h.starts) : starts.toLocaleDateString("en-GB", { day: "numeric", month: "short", ...(days > 300 && { year: "numeric" }) });
  const left = !h.onNow && starts.getTime() > Date.now() && days < 60 ? `in ${until(starts.toISOString())}` : null;
  return (
    <li>
      <Link href={`/community?view=events#${eventAnchor(h)}`}>
        {src ? <Image src={src} alt="" width={48} height={48} sizes="48px" /> : <i data-kind={h.kind} aria-hidden="true"><Icon /></i>}
        <span>
          <b>{h.title}</b>
          <small>{[time, h.place ?? (h.online ? "Online" : left)].filter(Boolean).join(", ")}</small>
        </span>
      </Link>
    </li>
  );
}
