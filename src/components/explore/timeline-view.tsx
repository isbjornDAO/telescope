"use client";

import { useEffect, useLayoutEffect, useMemo, useRef, useState, type PointerEvent } from "react";
import { useSearchParams } from "next/navigation";
import { Link } from "next-view-transitions";
import { ChevronLeft, ChevronRight } from "lucide-react";
import "./explore.css";
import { StoryPicture } from "@/components/stories/story-picture";
import { Button } from "@/components/ui/button";
import { timelineOf } from "@/lib/explore/stories";
import type { Story } from "@/lib/stories";
import { TimelineStage } from "./timeline-stage";

/** Two looks while Bear picks one: photos along a line, or `?look=2`, one big photo over a line of small ones. Then the other one goes. */
export default function TimelineView({ stories }: { stories: Story[] }) {
  return useSearchParams().get("look") === "2" ? <TimelineStage stories={stories} /> : <PhotoLine stories={stories} />;
}

/** Every story as a photo on one line, above and below it in turn, oldest to newest. It opens on the newest. */
function PhotoLine({ stories }: { stories: Story[] }) {
  const line = useRef<HTMLOListElement>(null);
  const stops = useMemo(() => timelineOf(stories), [stories]);
  const spots = useMemo(() => stops.flatMap(({ year, month, stories: some }) => some.map((story, i) => ({ story, year, month, first: i === 0 }))), [stops]);
  const years = useMemo(() => Array.from(new Set(stops.map((s) => s.year))), [stops]);
  const [year, setYear] = useState(years[years.length - 1]);
  const [ends, setEnds] = useState({ start: false, end: true });

  const look = () => {
    const el = line.current;
    if (!el) return;
    const middle = el.scrollLeft + el.clientWidth / 2;
    const near = Array.from(el.children as HTMLCollectionOf<HTMLElement>).reduce((best, li) => (Math.abs(li.offsetLeft + li.offsetWidth / 2 - middle) < Math.abs(best.offsetLeft + best.offsetWidth / 2 - middle) ? li : best));
    const ends = { start: el.scrollLeft < 8, end: el.scrollLeft > el.scrollWidth - el.clientWidth - 8 };
    setEnds((had) => (had.start === ends.start && had.end === ends.end ? had : ends));
    setYear(ends.end ? years[years.length - 1] : ends.start ? years[0] : near.dataset.year!);
  };
  useLayoutEffect(() => {
    const el = line.current;
    if (el) el.scrollLeft = el.scrollWidth;
    look();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [spots]);
  useEffect(() => {
    addEventListener("resize", look);
    return () => removeEventListener("resize", look);
  });

  const move = (by: number) => line.current?.scrollBy({ left: by * line.current.clientWidth * 0.8, behavior: "smooth" });
  const goTo = (to: string) => {
    const el = line.current;
    const li = el?.querySelector<HTMLElement>(`[data-year="${to}"]`);
    if (el && li) el.scrollTo({ left: li.offsetLeft - 24, behavior: "smooth" });
  };

  // A mouse pulls it along. A finger already does.
  const pull = useRef<{ x: number; from: number; moved: boolean } | null>(null);
  const down = (e: PointerEvent<HTMLElement>) => {
    if (e.pointerType === "mouse" && e.button === 0) pull.current = { x: e.clientX, from: line.current!.scrollLeft, moved: false };
  };
  const drag = (e: PointerEvent<HTMLElement>) => {
    const p = pull.current;
    if (!p || !line.current) return;
    if (!p.moved && Math.abs(e.clientX - p.x) < 6) return;
    if (!p.moved) line.current.setPointerCapture(e.pointerId);
    p.moved = true;
    line.current.scrollLeft = p.from - (e.clientX - p.x);
  };

  return (
    <>
      <ol
        ref={line}
        className="photo-line"
        onScroll={look}
        onPointerDown={down}
        onPointerMove={drag}
        onPointerUp={() => setTimeout(() => (pull.current = null))}
        onPointerCancel={() => (pull.current = null)}
        onDragStart={(e) => e.preventDefault()}
        onClickCapture={(e) => pull.current?.moved && (e.preventDefault(), e.stopPropagation())}
      >
        {spots.map(({ story, year, month, first }) => (
          <li key={story.id} data-year={year}>
            <Link href={`/stories/${story.id}`}>
              <StoryPicture story={story} sizes="300px" />
              <span>
                <b>{story.head}</b>
                <small><strong>{story.num}</strong> {story.by}</small>
              </span>
            </Link>
            <i data-first={first || undefined}>{first && <time>{month ? `${month} ${year}` : `${year}`}</time>}</i>
          </li>
        ))}
      </ol>
      <div className="explore-hint photo-line-tools">
        <div className="years" role="group" aria-label="Year">
          {years.map((y) => <button key={y} type="button" aria-pressed={year === y} onClick={() => goTo(y)}>{y}</button>)}
        </div>
        <span>
          <Button type="button" variant="sky" size="icon" aria-label="Earlier" disabled={ends.start} onClick={() => move(-1)}><ChevronLeft aria-hidden="true" /></Button>
          <Button type="button" variant="sky" size="icon" aria-label="Later" disabled={ends.end} onClick={() => move(1)}><ChevronRight aria-hidden="true" /></Button>
        </span>
      </div>
    </>
  );
}
