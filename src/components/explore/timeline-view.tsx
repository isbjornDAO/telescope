"use client";

import { useLayoutEffect, useMemo, useRef, useState } from "react";
import { createPortal } from "react-dom";
import { Link } from "next-view-transitions";
import { Timeline } from "vis-timeline/standalone";
import "vis-timeline/styles/vis-timeline-graph2d.min.css";
import "./explore.css";
import { TeamMark } from "@/components/mark";
import { storyDate } from "@/lib/explore/stories";
import type { Story } from "@/lib/stories";

const DAY = 864e5;
const MONTH = 30.44 * DAY;
/** From this many in one month they stand as one short list. A date is no finer than its month, and a pile that high would leave the panel. */
const MANY = 3;

/** One place on the line: a story, or a month's stories together. */
interface Spot { id: string; start: Date; stories: Story[]; holder: HTMLDivElement }

const hrefOf = (story: Story) => `/stories/${story.id}`;

/** The story under the pointer. The library takes the tap, so the links themselves cannot. */
function linkAt(holder: HTMLElement, { x, y }: { x: number; y: number }) {
  const links = Array.from(holder.querySelectorAll("a"));
  if (links.length === 1) return links[0];
  return links.find((a) => {
    const r = a.getBoundingClientRect();
    return x >= r.left && x <= r.right && y >= r.top && y <= r.bottom;
  });
}

export default function TimelineView({ stories }: { stories: Story[] }) {
  const box = useRef<HTMLDivElement>(null);
  /** Older stories lie to the left of what it opens on. */
  const [back, setBack] = useState(false);
  /** The library places an element for each spot. What is inside it is ours. */
  const spots = useMemo(() => {
    const months = new Map<number, Story[]>();
    for (const story of stories) {
      const start = Number(storyDate(story) ?? NaN);
      if (start) months.set(start, [...(months.get(start) ?? []), story]);
    }
    return Array.from(months)
      .sort(([a], [b]) => a - b)
      .flatMap(([start, month]) =>
        (month.length < MANY ? month.map((story) => [story]) : [month]).map((some): Spot => ({ id: some[0].id, start: new Date(start), stories: some, holder: document.createElement("div") }))
      );
  }, [stories]);
  const dated = useMemo(() => spots.flatMap((spot) => spot.stories.map((story) => ({ story, spot }))), [spots]);

  useLayoutEffect(() => {
    const el = box.current;
    if (!el || !dated.length) return;
    // A name, the gap to the next one and the fade at the edge, as wide as explore.css makes them: narrower on a phone.
    const [name, gap, fade] = matchMedia("(max-width: 767px)").matches ? [84, 2, 8] : [140, 10, 28];
    const half = name / 2 + fade;
    const inner = el.clientWidth - 2 * half;
    // It opens on the newest months that fit side by side without their names meeting, and on two of them at least.
    const starts = Array.from(new Set(spots.map((spot) => Number(spot.start))));
    const [oldest, second, newest] = [starts[0], starts[Math.max(0, starts.length - 2)], starts[starts.length - 1]];
    const first = Math.min(second, starts.find((start) => newest - start <= (inner / (name + gap)) * MONTH) ?? newest);
    setBack(first > oldest);
    const timeline = new Timeline(el, [], {
      height: "100%",
      min: oldest - 365 * DAY,
      max: newest + 365 * DAY,
      zoomMin: 60 * DAY,
      zoomKey: "ctrlKey",
      margin: { item: { horizontal: gap, vertical: 10 }, axis: 14 },
      showCurrentTime: false,
    });
    // The window first, then the stories: the other way round, the library can leave the older ones lying at the edge.
    const room = ((newest - first) * half) / inner; // so the first and the last stand whole
    timeline.setWindow(first - room, newest + room, { animation: false });
    timeline.setItems(
      spots.map(({ id, start, holder, stories: [story, more] }) => ({ id, start, content: holder as unknown as string, title: more ? undefined : story.head, className: Number(start) < first ? "earlier" : undefined }))
    );
    // Until somebody moves it, nothing older than the first stands half in at the edge.
    el.dataset.opening = "";
    const moved = () => delete el.dataset.opening;
    timeline.on("rangechange", moved);
    const spotOf = (id: unknown) => spots.find((spot) => spot.id === id);
    timeline.on("select", ({ items: [id], event }: { items: string[]; event: { center: { x: number; y: number }; srcEvent: MouseEvent } }) => {
      const spot = spotOf(id);
      if (spot) linkAt(spot.holder, event.center)?.dispatchEvent(new MouseEvent("click", event.srcEvent));
    });
    // In a month's list, the one name the pointer is on answers.
    let over: Element | undefined;
    const point = (now?: Element) => {
      if (now === over) return;
      over?.removeAttribute("data-over");
      now?.setAttribute("data-over", "");
      over = now;
    };
    const leave = () => point();
    timeline.on("mouseMove", ({ item, event }: { item: string | null; event: MouseEvent }) => {
      const spot = spotOf(item);
      point(spot && spot.stories.length > 1 ? linkAt(spot.holder, { x: event.clientX, y: event.clientY }) : undefined);
    });
    el.addEventListener("mouseleave", leave);
    // By keyboard, the arrows go from story to story and the timeline follows.
    const walk = (e: KeyboardEvent) => {
      const way = e.key === "ArrowLeft" ? -1 : e.key === "ArrowRight" ? 1 : 0;
      const href = (e.target as Element).closest("a")?.getAttribute("href");
      const at = dated.findIndex(({ story }) => hrefOf(story) === href);
      const next = way && at >= 0 && dated[at + way];
      if (!next) return;
      e.preventDefault();
      timeline.moveTo(next.spot.start, { animation: false });
      requestAnimationFrame(() => next.spot.holder.querySelector<HTMLAnchorElement>(`a[href="${hrefOf(next.story)}"]`)?.focus({ preventScroll: true }));
    };
    el.addEventListener("keydown", walk);
    return () => {
      el.removeEventListener("keydown", walk);
      el.removeEventListener("mouseleave", leave);
      timeline.destroy();
      moved();
      el.replaceChildren();
    };
  }, [spots, dated]);

  const who = (story: Story, className: string) => (
    <Link href={hrefOf(story)} className={className}>
      <TeamMark team={story} /> <b>{story.by}</b> <span className="sr-only">{story.head}</span>
    </Link>
  );
  const undated = stories.length - dated.length;
  if (!dated.length) return <p className="explore-note">No dates to show here. See the list.</p>;
  return (
    <>
      <div ref={box} className="explore-night explore-timeline explore-few" />
      {spots.map(({ id, stories: some, holder }) =>
        createPortal(
          some.length === 1 ? (
            who(some[0], "explore-node")
          ) : (
            <ul className="explore-month">
              {some.map((story) => (
                <li key={story.id}>{who(story, "explore-who")}</li>
              ))}
            </ul>
          ),
          holder,
          id
        )
      )}
      <p className="explore-hint">
        {back && "Drag to go back. "}
        {undated > 0 && `${undated} more ${undated === 1 ? "is" : "are"} only in the list.`}
      </p>
    </>
  );
}
