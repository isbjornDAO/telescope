"use client";

import { useState } from "react";
import { ChevronLeft, ChevronRight } from "lucide-react";
import { Button } from "@/components/ui/button";
import { dayKey, onDay, type Happening } from "@/lib/happenings";

const DAYS = ["Mon", "Tue", "Wed", "Thu", "Fri", "Sat", "Sun"];
const monthName = new Intl.DateTimeFormat("en-GB", { month: "long", year: "numeric" });
const wholeDay = new Intl.DateTimeFormat("en-GB", { weekday: "long", day: "numeric", month: "long" });

/** Whole weeks, Monday first, that cover the month. */
export function weeks(month: Date): Date[] {
  const [y, m] = [month.getFullYear(), month.getMonth()];
  const lead = (new Date(y, m, 1).getDay() + 6) % 7;
  const count = Math.ceil((lead + new Date(y, m + 1, 0).getDate()) / 7) * 7;
  return Array.from({ length: count }, (_, i) => new Date(y, m, 1 - lead + i));
}

export const KINDS: [Happening["kind"], string][] = [["event", "Live events"], ["trip", "Trips"], ["day", "World days"]];

interface Props {
  all: Happening[];
  /** The day the list beside it starts from. */
  day: string;
  today: string;
  onDay: (day: string) => void;
  /** Kinds that are left out. */
  off: Happening["kind"][];
  onOff: (kind: Happening["kind"]) => void;
}

/** The month, small. A day with something on carries its colour, one line across for a trip, and pressing it takes you there. */
export function Month({ all, day, today, onDay: go, off, onOff }: Props) {
  const [month, setMonth] = useState(() => new Date());
  const turn = (by: number) => setMonth((m) => new Date(m.getFullYear(), m.getMonth() + by, 1));
  return (
    <section aria-labelledby="month" className="month">
      <header>
        <h2 id="month" aria-live="polite">{monthName.format(month)}</h2>
        {(day !== today || dayKey(month).slice(0, 7) !== today.slice(0, 7)) && <Button type="button" variant="quiet" onClick={() => { setMonth(new Date()); go(today); }}>Today</Button>}
        <Button type="button" variant="quiet" aria-label="Month before" onClick={() => turn(-1)}><ChevronLeft aria-hidden="true" /></Button>
        <Button type="button" variant="quiet" aria-label="Month after" onClick={() => turn(1)}><ChevronRight aria-hidden="true" /></Button>
      </header>
      <ol className="month-names" aria-hidden="true">
        {DAYS.map((d) => <li key={d}>{d[0]}</li>)}
      </ol>
      <ol className="month-days">
        {weeks(month).map((date) => {
          const key = dayKey(date);
          const on = onDay(all, key);
          const mark = on[0];
          return (
            <li key={key} data-out={date.getMonth() !== month.getMonth() || undefined}>
              <button
                type="button"
                disabled={!on.length && key !== today}
                aria-pressed={day === key}
                aria-current={key === today ? "date" : undefined}
                aria-label={`${wholeDay.format(date)}${on.length ? `: ${on.map((h) => h.title).join(", ")}` : ""}`}
                onClick={() => go(key)}
              >
                {date.getDate()}
              </button>
              {mark && <i data-kind={mark.kind} data-long={(mark.kind !== "event" && mark.ends && mark.ends !== mark.starts) || undefined} aria-hidden="true" />}
            </li>
          );
        })}
      </ol>
      <div className="month-kinds" role="group" aria-label="Show">
        {KINDS.map(([kind, label]) => (
          <button key={kind} type="button" aria-pressed={!off.includes(kind)} onClick={() => onOff(kind)}><i data-kind={kind} aria-hidden="true" /> {label}</button>
        ))}
      </div>
    </section>
  );
}
