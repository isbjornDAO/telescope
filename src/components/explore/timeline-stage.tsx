"use client";

import { useEffect, useMemo, useRef, useState, type KeyboardEvent } from "react";
import { Link } from "next-view-transitions";
import { StoryNumber } from "@/components/stories/story-row";
import { PictureBy, StoryPicture } from "@/components/stories/story-picture";
import { buttonVariants } from "@/components/ui/button";
import { timelineOf } from "@/lib/explore/stories";
import type { Story } from "@/lib/stories";

/** More than this in one month and they stand two by two. */
const TALL = 3;

/** All the years at once: a small photo for every story, piled up by month, and the one you point at large above them. */
export function TimelineStage({ stories }: { stories: Story[] }) {
  const stops = useMemo(() => timelineOf(stories), [stories]);
  const all = useMemo(() => stops.flatMap((s) => s.stories), [stops]);
  const [id, setId] = useState(all[all.length - 1].id);
  const on = all.find((s) => s.id === id) ?? all[all.length - 1];
  const line = useRef<HTMLOListElement>(null);
  useEffect(() => {
    if (line.current) line.current.scrollLeft = line.current.scrollWidth;
  }, [stops]);

  const keys = (e: KeyboardEvent) => {
    const way = e.key === "ArrowLeft" ? -1 : e.key === "ArrowRight" ? 1 : 0;
    const next = way && all[all.indexOf(on) + way];
    if (!next) return;
    e.preventDefault();
    setId(next.id);
    line.current?.querySelector<HTMLElement>(`[data-story="${next.id}"]`)?.focus();
  };
  return (
    <>
      <article className="stage">
        <div className="stage-photo">
          <StoryPicture key={on.id} story={on} sizes="(max-width: 767px) 100vw, 620px" />
          <PictureBy id={on.id} />
        </div>
        <div className="stage-words">
          <time>{on.when}</time>
          <h2><Link href={`/stories/${on.id}`}>{on.head}</Link></h2>
          <StoryNumber story={on} />
          <p>{on.by}</p>
          <Link href={`/stories/${on.id}`} className={buttonVariants()}>Read it</Link>
        </div>
      </article>
      <ol ref={line} className="stage-line" onKeyDown={keys}>
        {stops.map(({ year, month, stories: some }, i) => (
          <li key={`${month ?? ""}${year}`} data-year={year !== stops[i - 1]?.year ? year : undefined} data-tall={some.length > TALL || undefined}>
            {some.map((s) => (
              <button key={s.id} type="button" data-story={s.id} aria-pressed={s.id === on.id} aria-label={`${s.head}, ${s.when}`} onClick={() => setId(s.id)} onMouseEnter={() => setId(s.id)}>
                <StoryPicture story={s} sizes="48px" />
              </button>
            ))}
            <time>{month ?? "·"}</time>
          </li>
        ))}
      </ol>
    </>
  );
}
