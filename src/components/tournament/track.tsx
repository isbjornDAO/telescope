"use client";

import Image from "next/image";
import { useState, type CSSProperties, type ReactNode } from "react";
import { Calendar, FileCheck, Scale, Trophy, Users, type LucideIcon } from "lucide-react";
import { Mark } from "@/components/mark";
import { lookOf } from "@/components/projects/topics";
import { IMPACT_ICONS } from "@/components/tournament/result";
import type { ClimateEvent } from "@/lib/climate-events";

/** One project on the track: its lane, and how many stages it has done. */
export interface Runner { id: string; lane: string; done: number; title: string; topic: string; emoji: string | null; won?: boolean }

interface Props {
  event: ClimateEvent;
  runners?: Runner[];
  /** The stage it is in now, to mark it along the top. */
  now?: number;
  /** The main button. */
  children?: ReactNode;
}

/** The competition seen from above: a lane for each thing you can change, a mark for each stage, and the bear at the finish. */
export function Track({ event, runners = [], now, children }: Props) {
  const [open, setOpen] = useState(event.lanes[0].id);
  const last = event.stages.length - 1;
  return (
    <section className="race" style={{ "--stages": last } as CSSProperties}>
      <header>
        <div>
          <h2>{event.title}</h2>
          <p>{event.line}</p>
          <div className="race-go">
            {children}
            <span><Calendar aria-hidden="true" /> {event.when}</span>
          </div>
        </div>
        <Image src="/logo.png" alt="" width={384} height={346} className="race-bear" priority />
      </header>
      <ol className="race-marks" aria-label="Stages">
        {event.stages.map((name, i) => <li key={name} style={{ "--at": i / last } as CSSProperties} aria-current={now === i ? "step" : undefined}>{/^\d+$/.test(name) && <span className="sr-only">Week </span>}{name}</li>)}
      </ol>
      <ul className="race-lanes">
        {event.lanes.map((lane) => {
          const Icon = IMPACT_ICONS[lane.id] ?? lookOf(lane.id).Icon;
          const here = runners.filter((r) => r.lane === lane.id);
          return (
            <li key={lane.id} data-open={open === lane.id || undefined} style={{ "--tone": lane.tone } as CSSProperties} onPointerEnter={(e) => e.pointerType === "mouse" && setOpen(lane.id)}>
              <button type="button" aria-expanded={open === lane.id} onClick={() => setOpen(lane.id)}><Icon aria-hidden="true" /> {lane.name}</button>
              <div className="race-brief">
                <p><b>{lane.brief}</b> {lane.proof}</p>
                <p><small>{event.example ? "You could build" : "Made-up example"}</small> {lane.example}</p>
              </div>
              {here.map((r, i) => (
                <a key={r.id} href={`#entry-${r.id}`} className="racer" data-won={r.won || undefined} style={{ "--at": r.done / last, "--i": here.slice(0, i).filter((o) => o.done === r.done).length } as CSSProperties} title={r.title} aria-label={r.title}>
                  <Mark title={r.title} tone={lookOf(r.topic).tone} emoji={r.emoji} />
                </a>
              ))}
            </li>
          );
        })}
      </ul>
    </section>
  );
}

const FACTS: { key: keyof ClimateEvent["facts"]; Icon: LucideIcon; name: string }[] = [
  { key: "who", Icon: Users, name: "Who" },
  { key: "entry", Icon: FileCheck, name: "You hand in" },
  { key: "judging", Icon: Scale, name: "How it is decided" },
  { key: "winners", Icon: Trophy, name: "Winners" },
];

/** The rules, in four lines. */
export function EventFacts({ event }: { event: ClimateEvent }) {
  return (
    <dl className="race-facts">
      {FACTS.map(({ key, Icon, name }) => (
        <div key={key}>
          <dt><Icon aria-hidden="true" /> {name}</dt>
          <dd>{event.facts[key]}</dd>
        </div>
      ))}
    </dl>
  );
}
