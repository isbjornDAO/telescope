"use client";

import { useEffect, useMemo, useRef } from "react";
import { useEarth } from "@/components/earth/use-earth";
import { project } from "@/lib/earth";
import { SIGHTINGS, satUrl } from "@/lib/sightings";
import type { Story } from "@/lib/stories";
import { cn } from "@/lib/utils";

export interface EarthProps {
  stories: Story[];
  picked: Story | null;
  onPick: (story: Story | null) => void;
  className?: string;
}

/**
 * The real Earth, with today's day and night on it. Turn it, pick a light, and
 * the telescope zooms in to a satellite photo of that story's place.
 */
export function Earth({ stories, picked, onPick, className }: EarthProps) {
  const pins = useRef<(HTMLButtonElement | null)[]>([]);
  const aim = useMemo(() => picked && { at: SIGHTINGS[picked.id].point, zoom: 3.4, still: true }, [picked]);
  const { canvas, failed, redraw } = useEarth(aim, ({ centre, zoom, middle, ball }) => {
    stories.forEach((story, i) => {
      const pin = pins.current[i];
      if (!pin) return;
      const spot = project(SIGHTINGS[story.id].point, centre);
      const r = ball * zoom;
      pin.style.transform = `translate(-50%,-50%) translate(${middle + spot.x * r}px,${middle - spot.y * r}px)`;
      pin.style.visibility = spot.z > 0.12 && zoom < 1.15 ? "visible" : "hidden";
    });
  });
  useEffect(redraw, [stories, redraw]);

  // Fetch a photo as soon as someone points at its light, so the zoom lands on it.
  const warm = (id: string) => {
    new Image().src = satUrl(id);
  };

  return (
    <div className={cn("earth", picked && "earth-near", className)}>
      <canvas ref={canvas} className="earth-canvas" aria-hidden="true" />
      {failed && <div className="earth-flat" aria-hidden="true" />}
      {/* eslint-disable-next-line @next/next/no-img-element */}
      {picked && <img key={picked.id} src={satUrl(picked.id)} alt={`Satellite photo: ${SIGHTINGS[picked.id].what}`} className="earth-photo" />}
      <div className="earth-lens" aria-hidden="true" />
      {!failed &&
        stories.map((story, i) => (
          <button
            key={story.id}
            ref={(el) => {
              pins.current[i] = el;
            }}
            type="button"
            className="earth-pin"
            style={{ visibility: "hidden" }}
            onPointerEnter={() => warm(story.id)}
            onFocus={() => warm(story.id)}
            onClick={() => onPick(story)}
          >
            <span className="earth-dot" />
            <span className="earth-name">{SIGHTINGS[story.id].what}</span>
          </button>
        ))}
    </div>
  );
}
