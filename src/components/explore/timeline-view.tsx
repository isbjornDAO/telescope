"use client";

import { useEffect, useMemo, useRef } from "react";
import { useRouter } from "next/navigation";
import { Timeline } from "vis-timeline/standalone";
import "vis-timeline/styles/vis-timeline-graph2d.min.css";
import "./explore.css";
import { storyDate } from "@/lib/explore/stories";
import { satThumb } from "@/lib/sightings";
import type { Story } from "@/lib/stories";

const DAY = 864e5;

export default function TimelineView({ stories }: { stories: Story[] }) {
  const box = useRef<HTMLDivElement>(null);
  const router = useRouter();
  const dated = useMemo(
    () => stories.flatMap((story) => {
      const date = storyDate(story);
      return date ? [{ story, date }] : [];
    }),
    [stories]
  );

  useEffect(() => {
    const el = box.current;
    if (!el || !dated.length) return;
    const items =
      dated.map(({ story, date }) => {
        const content = document.createElement("span");
        const picture = new Image(112, 70);
        picture.src = satThumb(story.id);
        picture.alt = "";
        const name = document.createElement("b");
        name.textContent = story.by;
        content.append(picture, name);
        return { id: story.id, start: date, content: content as unknown as string };
      });
    const times = dated.map((d) => d.date.getTime());
    const newest = Math.max(...times);
    const span = el.clientWidth < 600 ? 260 : 620;
    const timeline = new Timeline(el, items, {
      minHeight: "360px",
      start: new Date(newest - span * DAY),
      end: new Date(newest + 70 * DAY),
      min: new Date(Math.min(...times) - 200 * DAY),
      max: new Date(newest + 400 * DAY),
      zoomMin: 60 * DAY,
      zoomKey: "ctrlKey",
      margin: { item: 10 },
    });
    timeline.on("select", ({ items: picked }: { items: string[] }) => {
      if (picked[0]) router.push(`/stories/${picked[0]}`);
    });
    return () => timeline.destroy();
  }, [dated, router]);

  const undated = stories.length - dated.length;
  return (
    <div className="explore-timeline p-3 sm:p-4 space-y-2">
      <div ref={box} />
      <p className="mx-auto text-center text-xs text-muted-foreground">
        Drag sideways to move through time. Tap a story to open it.
        {undated > 0 && ` ${undated} ${undated === 1 ? "story names" : "stories name"} only a year, so ${undated === 1 ? "it stays" : "they stay"} in the list.`}
      </p>
    </div>
  );
}
