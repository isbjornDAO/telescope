"use client";

import { useRef, useState, type DragEvent, type KeyboardEvent, type PointerEvent } from "react";
import dynamic from "next/dynamic";
import { ChevronsLeftRight, ZoomIn } from "lucide-react";
import { Button } from "@/components/ui/button";
import { PhotoCredit, StoryPhoto } from "@/components/stories/story-photo";
import { seriesOf } from "@/lib/places";
import { sightingDate, SIGHTINGS } from "@/lib/sightings";
import type { Story } from "@/lib/stories";

const CloserLook = dynamic(() => import("@/components/stories/closer-look"), { ssr: false });

/** The photo at the top of a story. Swipe it to move through time, or open it to look closer. */
export function StoryLens({ story }: { story: Story }) {
  const frames = seriesOf(story.id);
  const last = frames.length - 1;
  // null shows the story's own photo; a number shows that day of the timelapse.
  const [at, setAt] = useState<number | null>(null);
  const [closer, setCloser] = useState(false);
  const drag = useRef<{ x: number; from: number } | null>(null);
  const sighting = SIGHTINGS[story.id];

  const go = (n: number) => setAt(Math.max(0, Math.min(last, n)));
  const down = (e: PointerEvent<HTMLDivElement>) => {
    if ((e.target as HTMLElement).closest("button")) return;
    e.currentTarget.setPointerCapture(e.pointerId);
    drag.current = { x: e.clientX, from: at ?? last };
  };
  const move = (e: PointerEvent<HTMLDivElement>) => {
    if (!drag.current) return;
    const step = e.currentTarget.clientWidth / (frames.length + 1);
    const moved = Math.round((drag.current.x - e.clientX) / step);
    // Pull right for earlier, left for later, like turning pages.
    if (moved || at !== null) go(drag.current.from + moved);
  };
  const up = () => (drag.current = null);
  const keys = (e: KeyboardEvent) => {
    if (e.key === "ArrowLeft") go((at ?? last) - 1);
    else if (e.key === "ArrowRight") go((at ?? last) + 1);
    else return;
    e.preventDefault();
  };

  const swipe = frames.length > 1 && {
    onDragStart: (e: DragEvent) => e.preventDefault(),
    onPointerDown: down,
    onPointerMove: move,
    onPointerUp: up,
    onPointerCancel: up,
    onKeyDown: keys,
    tabIndex: 0,
    role: "slider",
    "aria-label": `${sighting.what} over time. Swipe or use the arrow keys.`,
    "aria-valuemin": 0,
    "aria-valuemax": last,
    "aria-valuenow": at ?? last,
    "aria-valuetext": sightingDate({ ...sighting, date: frames[at ?? last].date }),
  };

  return (
    <div className="story-view">
      <div className="story-lens-wrap">
        <div className="story-lens" data-time={frames.length > 1 || undefined} {...swipe}>
          <StoryPhoto story={story} sizes="100vw" priority grow />
          {frames.map((f, i) => (
            // Plain images: the frames must all be ready before a swipe.
            // eslint-disable-next-line @next/next/no-img-element
            <img key={f.date} src={f.url} alt="" draggable={false} loading="lazy" className="story-frame" data-on={at !== null && i <= at ? "" : undefined} />
          ))}
          {frames.length > 1 && (
            <div className="story-time" aria-hidden="true">
              {at === null ? (
                <b>
                  <ChevronsLeftRight className="h-5 w-5" /> Swipe through time
                </b>
              ) : (
                <b>{sightingDate({ ...sighting, date: frames[at].date })}</b>
              )}
              <span>
                {frames.map((f, i) => (
                  <i key={f.date} data-on={i === (at ?? last) ? "" : undefined} />
                ))}
              </span>
            </div>
          )}
        </div>
        <Button type="button" className="story-closer" onClick={() => setCloser(true)}>
          <ZoomIn className="mr-2 h-5 w-5" aria-hidden="true" /> Look closer
        </Button>
      </div>
      <PhotoCredit story={story} date={at === null ? undefined : frames[at].date} />
      {closer && <CloserLook story={story} onClose={() => setCloser(false)} />}
    </div>
  );
}
