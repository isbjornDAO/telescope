"use client";

import { useEffect, useState } from "react";
import { EventCard, eventAnchor } from "@/components/community/event-card";
import { useHappenings } from "@/hooks/use-happenings";
import { byMonth, when, type Happening } from "@/lib/happenings";

const WHERE = [
  ["all", "All"],
  ["online", "Online"],
  ["there", "In person"],
] as const;
type Where = (typeof WHERE)[number][0];

const fits = (h: Happening, where: Where) => where === "all" || (where === "online" ? Boolean(h.online || h.kind === "event") : Boolean(h.place));
const MONTH = new Intl.DateTimeFormat("en-GB", { month: "long" });
const title = (month: string) => `${MONTH.format(when(`${month}-01`))}${month.startsWith(String(new Date().getFullYear())) ? "" : ` ${month.slice(0, 4)}`}`;

/** Everything coming up, soonest first, month by month: live events, trips, meetings and world days. */
export function Events() {
  const { all } = useHappenings();
  const [where, setWhere] = useState<Where>("all");
  // What is still to come depends on the visitor's own clock, so it is filled in there. So is the one a link asked for.
  const [awake, setAwake] = useState(false);
  const [asked, setAsked] = useState("");
  useEffect(() => {
    setAwake(true);
    const read = () => setAsked(decodeURIComponent(location.hash.slice(1)));
    read();
    addEventListener("hashchange", read);
    return () => removeEventListener("hashchange", read);
  }, []);
  const there = awake && all.some((h) => eventAnchor(h) === asked);
  useEffect(() => {
    if (there) document.getElementById(asked)?.scrollIntoView({ block: "center" });
  }, [there, asked]);

  const months = awake ? byMonth(all.filter((h) => fits(h, where))) : [];
  return (
    <>
      <div className="talk-bar">
        <h1>Events</h1>
        <div className="page-tabs" role="group" aria-label="Where">
          {WHERE.map(([id, label]) => (
            <button key={id} type="button" aria-pressed={where === id} onClick={() => setWhere(id)}>{label}</button>
          ))}
        </div>
      </div>
      {!awake && <div className="home-waiting" aria-label="Loading"><span className="!h-48" /><span className="!h-48" /></div>}
      {months.map(({ month, list }) => (
        <section key={month} className="event-month" aria-labelledby={`m-${month}`}>
          <h2 id={`m-${month}`}>{title(month)}</h2>
          {list.map((h) => <EventCard key={h.id} h={h} picked={eventAnchor(h) === asked} />)}
        </section>
      ))}
      {awake && !months.length && <p className="stream-note">Nothing here yet.</p>}
    </>
  );
}
