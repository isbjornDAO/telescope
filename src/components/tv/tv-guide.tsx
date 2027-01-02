/* eslint-disable @next/next/no-img-element */
"use client";

import { useEffect, useRef, useState, type CSSProperties } from "react";
import { X } from "lucide-react";
import { Button } from "@/components/ui/button";
import { CHANNELS, onAir, stillOf } from "@/lib/tv";

/** The same hours as the clock at the top of every page. */
const CLOCK = new Intl.DateTimeFormat([], { hour: "numeric", minute: "2-digit" });
const DAY = new Intl.DateTimeFormat("en-GB", { weekday: "long", day: "numeric", month: "long" });

interface Props { playing: number; onPick: (channel: number) => void; onClose: () => void }

/** The TV guide, on the television itself: a window onto every channel, with what is on now and what comes next. */
export function TvGuide({ playing, onPick, onClose }: Props) {
  const wall = useRef<HTMLDivElement>(null);
  const [now, setNow] = useState(() => Date.now());
  useEffect(() => {
    const tick = setInterval(() => setNow(Date.now()), 1_000);
    return () => clearInterval(tick);
  }, []);
  useEffect(() => wall.current?.querySelector<HTMLButtonElement>("[aria-current]")?.focus({ preventScroll: true }), []);

  return (
    <div className="guide-wall" ref={wall} role="group" aria-label="TV guide">
      <div className="guide-clock">
        <h2>TV guide</h2>
        <p><b>{CLOCK.format(now)}</b><span>{DAY.format(now)}</span></p>
        <Button type="button" variant="quiet" aria-label="Close the guide" onClick={onClose}><X aria-hidden="true" /></Button>
      </div>
      {CHANNELS.map((channel, i) => {
        const { film, at, ends, next } = onAir(channel, now);
        const all = channel.films.length === 1;
        return (
          <button key={channel.id} type="button" aria-current={i === playing || undefined} onClick={() => onPick(i)}>
            <img src={stillOf(film)} alt="" style={{ objectPosition: film.look }} />
            <span className="guide-name"><i>{i + 1}</i> {channel.title}</span>
            <span className="guide-film">
              <b>{film.title}</b>
              <small>{all ? "A new picture every 10 minutes" : `${CLOCK.format(ends)} ${next.title}`}</small>
              {!all && <i style={{ "--gone": at / film.lasts } as CSSProperties} />}
            </span>
          </button>
        );
      })}
    </div>
  );
}
