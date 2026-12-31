"use client";

import { useEffect, useRef, useState, type CSSProperties } from "react";
import { Earth } from "@/components/earth/earth";
import { StorySighting } from "@/components/earth/story-sighting";
import { TeamMark } from "@/components/mark";
import { OrgLink } from "@/components/organisation/org-link";
import type { Story } from "@/lib/stories";

export default function GlobeView({ stories }: { stories: Story[] }) {
  const [picked, setPicked] = useState<Story | null>(null);
  const side = useRef<HTMLDivElement>(null);
  const shown = useRef<Story | null>(null);
  // A search can take the open story away.
  const story = picked && stories.includes(picked) ? picked : null;

  useEffect(() => {
    // The button that was pressed has gone, so a keyboard carries on from here.
    if (shown.current !== story && document.activeElement === document.body) side.current?.focus({ preventScroll: true });
    shown.current = story;
  }, [story]);

  return (
    <>
      <div className="explore-night globe-view" data-picked={story ? "" : undefined}>
        <Earth stories={stories} picked={story} onPick={setPicked} />
        <div ref={side} className="globe-view-side" tabIndex={-1}>
          {story ? (
            <>
              <OrgLink id={story.id} className="explore-who">
                <TeamMark team={story} /> <b>{story.by}</b>
              </OrgLink>
              <StorySighting story={story} stories={stories} onPick={setPicked} />
            </>
          ) : (
            <ul className="explore-all" style={{ "--rows": Math.ceil(stories.length / (stories.length > 8 ? 2 : 1)) } as CSSProperties}>
              {stories.map((s) => (
                <li key={s.id}>
                  <button type="button" className="explore-who" onClick={() => setPicked(s)}>
                    <TeamMark team={s} /> <b>{s.by}</b>
                  </button>
                </li>
              ))}
            </ul>
          )}
        </div>
      </div>
      <p className="explore-hint">{!story && "Turn the Earth. Each light is a story."}</p>
    </>
  );
}
