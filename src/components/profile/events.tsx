"use client";

import Link from "next/link";
import { clockTime, when, type Happening } from "@/lib/happenings";
import { shortDate } from "@/lib/organisations";

const MONTH = new Intl.DateTimeFormat("en-GB", { month: "short" });
const timeOf = (h: Happening) =>
  h.onNow ? "On now" : h.over ? `${shortDate(h.starts.slice(0, 10))}. Watch it back` : h.kind === "event" ? clockTime(h.starts) : `${shortDate(h.starts)} to ${shortDate(h.ends ?? h.starts)}`;

/** Coming up first, soonest on top, then the ones to watch back. */
const inOrder = (a: Happening, b: Happening) => (a.over ? 1 : 0) - (b.over ? 1 : 0) || (a.over ? -1 : 1) * a.starts.localeCompare(b.starts);

/** Live events and trips. Each one opens where people talk about it here. */
export const EventRows = ({ events }: { events: Happening[] }) => (
  <ul className="profile-sheet">
    {[...events].sort(inOrder).map((h) => (
      <li key={h.id}>
        <Link href={h.room ?? h.talk ?? "/calendar"} className="event-row" data-kind={h.kind} data-live={h.onNow || undefined}>
          <i aria-hidden="true"><b>{when(h.starts).getDate()}</b>{MONTH.format(when(h.starts))}</i>
          <span>
            <b>{h.title}</b>
            <span>{timeOf(h)}</span>
          </span>
        </Link>
      </li>
    ))}
  </ul>
);
