"use client";

import { useRef, useState, type CSSProperties, type KeyboardEvent } from "react";
import { ChevronLeft, ChevronRight, Radio, Snowflake } from "lucide-react";
import { Still } from "@/components/calendar/videos";
import { CommunityIcon } from "@/components/community/communities";
import { Button } from "@/components/ui/button";
import { SLOT, type Channel, type Show } from "@/lib/guide";
import { phaseOf } from "@/lib/live";
import { glide } from "@/lib/utils";
import type { Watch } from "@/lib/videos";

const HOUR = 2 * SLOT;
/** This many channels at first, so the days under the guide are not far away. */
const FEW = 4;
const CLOCK = new Intl.DateTimeFormat("en-GB", { hour: "2-digit", minute: "2-digit" });
const place = (at: number, length = 0) => ({ "--at": at, "--for": length }) as CSSProperties;

const ChannelIcon = ({ id }: { id: string }) =>
  id === "live" || id === "arctic" ? <i className="community-icon" data-channel={id} aria-hidden="true">{id === "live" ? <Radio /> : <Snowflake />}</i> : <CommunityIcon name={id} />;

interface Props { channels: Channel[]; from: number; to: number; now: number; playing: string | undefined; onPick: (watch: Watch) => void }

/** What is on, by channel and by hour. Press a picture and it plays. The Tab key stops here once; the arrow keys move inside it. */
export function Guide({ channels: every, from, to, now, playing, onPick }: Props) {
  const lane = useRef<HTMLDivElement>(null);
  const [whole, setWhole] = useState(false);
  const channels = whole ? every : every.slice(0, FEW);
  const [stop, setStop] = useState<string>();
  const hour = (at: number) => (at - from) / HOUR;
  const keyOf = (c: Channel, s: Show) => `${c.id} ${s.watch.id} ${s.from}`;
  const keys = channels.flatMap((c) => c.lines.flat().map((s) => keyOf(c, s)));
  const first = channels.flatMap((c) => c.lines.flat().filter((s) => s.watch.id === playing).map((s) => keyOf(c, s)))[0] ?? keys[0];
  const tab = stop && keys.includes(stop) ? stop : first;
  const slide = (by: number) => lane.current?.scrollBy({ left: by * lane.current.clientWidth * 0.7, behavior: glide() });

  const arrows = (e: KeyboardEvent<HTMLDivElement>) => {
    const at = (e.target as HTMLElement).closest("li");
    if (!at) return;
    const lines = Array.from(lane.current!.querySelectorAll("ol"));
    const beside = (by: number) => {
      const shows = Array.from(lines[lines.indexOf(at.parentElement as HTMLOListElement) + by]?.children ?? []) as HTMLElement[];
      return shows.filter((s) => Number(s.dataset.from) <= Number(at.dataset.from)).pop() ?? shows[0];
    };
    const next = { ArrowRight: at.nextElementSibling, ArrowLeft: at.previousElementSibling, ArrowDown: beside(1), ArrowUp: beside(-1) }[e.key];
    if (!next) return;
    e.preventDefault();
    next.querySelector("button")!.focus();
  };

  return (
    <section className="tv" aria-labelledby="tv">
      <header>
        <h2 id="tv">TV guide</h2>
        <Button type="button" variant="quiet" aria-label="Earlier" onClick={() => slide(-1)}><ChevronLeft aria-hidden="true" /></Button>
        <Button type="button" variant="quiet" aria-label="Later" onClick={() => slide(1)}><ChevronRight aria-hidden="true" /></Button>
      </header>
      <div className="tv-lane" ref={lane} onKeyDown={arrows}>
        <div className="tv-all" style={{ "--hours": hour(to) } as CSSProperties}>
          <p className="tv-hours" aria-hidden="true">
            {Array.from({ length: Math.ceil((to - from) / SLOT) }, (_, i) => from + i * SLOT).map((at) => (
              <span key={at} style={place(hour(at))}>{CLOCK.format(at)}</span>
            ))}
          </p>
          {channels.map((c) => (
            <div key={c.id} className="tv-channel" role="group" aria-label={c.title}>
              <p><ChannelIcon id={c.id} /> {c.title}</p>
              <div>
                {c.lines.map((line, i) => (
                  <ol key={i}>
                    {line[0].from >= from + SLOT && (
                      <li data-from={from} data-next="" style={place(0, hour(line[0].from))}>
                        <button type="button" tabIndex={-1} onClick={() => onPick(line[0].watch)}>
                          <Still url={line[0].watch.url} photo={line[0].watch.event?.team} />
                          <b><span>Live at {CLOCK.format(line[0].from)}<br />{line[0].watch.title}</span></b>
                        </button>
                      </li>
                    )}
                    {line.map((s) => (
                      <li key={s.from} data-from={s.from} style={place(hour(s.from), hour(s.to) - hour(s.from))}>
                        <button
                          type="button"
                          tabIndex={keyOf(c, s) === tab ? 0 : -1}
                          aria-current={s.watch.id === playing || undefined}
                          aria-label={`${CLOCK.format(s.from)}, ${s.watch.title}`}
                          onFocus={() => setStop(keyOf(c, s))}
                          onClick={() => onPick(s.watch)}
                        >
                          <Still url={s.watch.url} photo={s.watch.event?.team} />
                          {s.watch.event && phaseOf(s.watch.event, now) === "live" && <em>Live</em>}
                          <b><span>{s.watch.title}</span></b>
                        </button>
                      </li>
                    ))}
                  </ol>
                ))}
              </div>
            </div>
          ))}
          <i className="tv-now" style={place(hour(now))} aria-hidden="true" />
        </div>
      </div>
      {every.length > FEW && <Button type="button" variant="plain" size="sm" aria-expanded={whole} onClick={() => setWhole(!whole)}>{whole ? "Fewer channels" : `All ${every.length} channels`}</Button>}
    </section>
  );
}
