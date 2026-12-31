"use client";

import { useState } from "react";
import { ChevronLeft, ChevronRight } from "lucide-react";
import { Button } from "@/components/ui/button";
import { dayKey, onDay, type Happening } from "@/lib/happenings";

const DAYS = ["Mon", "Tue", "Wed", "Thu", "Fri", "Sat", "Sun"];
const monthName = new Intl.DateTimeFormat("en-GB", { month: "long", year: "numeric" });
export const wholeDay = new Intl.DateTimeFormat("en-GB", { weekday: "long", day: "numeric", month: "long" });

/** Whole weeks, Monday first, that cover the month. */
export function weeks(month: Date): Date[] {
  const [y, m] = [month.getFullYear(), month.getMonth()];
  const lead = (new Date(y, m, 1).getDay() + 6) % 7;
  const count = Math.ceil((lead + new Date(y, m + 1, 0).getDate()) / 7) * 7;
  return Array.from({ length: count }, (_, i) => new Date(y, m, 1 - lead + i));
}

/** A small month. Days with something on carry a mark, and tapping one shows what it is. */
export function Month({ all, day, onDay: pick }: { all: Happening[]; day: string | null; onDay: (day: string | null) => void }) {
  const [month, setMonth] = useState(() => new Date());
  const today = dayKey(new Date());
  const turn = (by: number) => setMonth((m) => new Date(m.getFullYear(), m.getMonth() + by, 1));
  return (
    <section aria-labelledby="month" className="month">
      <header>
        <h2 id="month" aria-live="polite">{monthName.format(month)}</h2>
        <Button type="button" variant="quiet" aria-label="Month before" onClick={() => turn(-1)}><ChevronLeft aria-hidden /></Button>
        <Button type="button" variant="quiet" aria-label="Month after" onClick={() => turn(1)}><ChevronRight aria-hidden /></Button>
      </header>
      <ol className="month-names" aria-hidden>
        {DAYS.map((d) => <li key={d}>{d[0]}</li>)}
      </ol>
      <ol className="month-days">
        {weeks(month).map((date) => {
          const key = dayKey(date);
          const on = onDay(all, key);
          return (
            <li key={key} data-out={date.getMonth() !== month.getMonth() || undefined}>
              <button
                type="button"
                disabled={!on.length}
                aria-pressed={day === key}
                aria-current={key === today ? "date" : undefined}
                aria-label={`${wholeDay.format(date)}${on.length ? `: ${on.map((h) => h.title).join(", ")}` : ""}`}
                onClick={() => pick(day === key ? null : key)}
              >
                {date.getDate()}
                {on.length > 0 && <i data-kind={on[0].kind} aria-hidden />}
              </button>
            </li>
          );
        })}
      </ol>
    </section>
  );
}
