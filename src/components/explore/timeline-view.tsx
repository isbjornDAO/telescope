"use client";

import { useLayoutEffect, useMemo, useRef } from "react";
import { createPortal } from "react-dom";
import { Link } from "next-view-transitions";
import { Timeline } from "vis-timeline/standalone";
import "vis-timeline/styles/vis-timeline-graph2d.min.css";
import "./explore.css";
import { TeamMark } from "@/components/mark";
import { storyDate } from "@/lib/explore/stories";
import type { Story } from "@/lib/stories";

const DAY = 864e5;
/** How many it opens on: the newest, side by side. */
const NEWEST = 6;

export default function TimelineView({ stories }: { stories: Story[] }) {
  const box = useRef<HTMLDivElement>(null);
  /** The library places an element for each story. What is inside it is ours. */
  const dated = useMemo(
    () => stories
      .flatMap((story) => {
        const start = storyDate(story);
        return start ? [{ story, start, holder: document.createElement("div") }] : [];
      })
      .sort((a, b) => Number(a.start) - Number(b.start)),
    [stories]
  );

  useLayoutEffect(() => {
    const el = box.current;
    if (!el || !dated.length) return;
    const [oldest, first, newest] = [dated[0], dated[Math.max(0, dated.length - NEWEST)], dated[dated.length - 1]].map((d) => Number(d.start));
    const timeline = new Timeline(el, [], {
      height: "100%",
      min: oldest - 365 * DAY,
      max: newest + 365 * DAY,
      zoomMin: 60 * DAY,
      zoomKey: "ctrlKey",
      margin: { item: 10, axis: 14 },
      showCurrentTime: false,
    });
    // The window first, then the stories: the other way round, the library can leave the older ones lying at the edge.
    const room = ((newest - first) * 70) / (el.clientWidth - 140); // half a name beyond the first and the last
    timeline.setWindow(first - room, newest + room, { animation: false });
    timeline.setItems(dated.map(({ story, start, holder }) => ({ id: story.id, start, content: holder as unknown as string, title: story.head })));
    timeline.on("select", ({ items: [id], event }: { items: string[]; event: { srcEvent: MouseEvent } }) =>
      dated.find((d) => d.story.id === id)?.holder.querySelector("a")?.dispatchEvent(new MouseEvent("click", event.srcEvent))
    );
    // By keyboard, the arrows go from story to story and the timeline follows.
    const walk = (e: KeyboardEvent) => {
      const way = e.key === "ArrowLeft" ? -1 : e.key === "ArrowRight" ? 1 : 0;
      const next = way && dated[dated.findIndex((d) => d.holder.contains(e.target as Node)) + way];
      if (!next) return;
      e.preventDefault();
      timeline.moveTo(next.start, { animation: false });
      requestAnimationFrame(() => next.holder.querySelector("a")?.focus({ preventScroll: true }));
    };
    el.addEventListener("keydown", walk);
    return () => {
      el.removeEventListener("keydown", walk);
      timeline.destroy();
      el.replaceChildren();
    };
  }, [dated]);

  const undated = stories.length - dated.length;
  if (!dated.length) return <p className="explore-note">No dates to show here. See the list.</p>;
  return (
    <>
      <div ref={box} className="explore-night explore-timeline explore-few" />
      {dated.map(({ story, holder }) =>
        createPortal(
          <Link href={`/stories/${story.id}`} className="explore-node">
            <TeamMark team={story} /> <b>{story.by}</b> <span className="sr-only">{story.head}</span>
          </Link>,
          holder,
          story.id
        )
      )}
      <p className="explore-hint">
        {dated.length > NEWEST && "Drag to go back. "}
        {undated > 0 && `${undated} more ${undated === 1 ? "is" : "are"} only in the list.`}
      </p>
    </>
  );
}
