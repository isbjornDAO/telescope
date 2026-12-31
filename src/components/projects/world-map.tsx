"use client";

import { useEffect, useMemo, useRef, useState, type CSSProperties } from "react";
import { useEarth, type Aim } from "@/components/earth/use-earth";
import { ProjectMark, type AnyProject } from "@/components/projects/tile";
import { lookOf } from "@/components/projects/topics";
import { project, turn } from "@/lib/earth";
import { BALL, CLOSE, frame, spread, widthOf, type Point } from "@/lib/project-map";
import { cn } from "@/lib/utils";

export type Placed = AnyProject & { home: NonNullable<AnyProject["home"]> };
export const isPlaced = (p: AnyProject): p is Placed => Boolean(p.home);

interface Props {
  /** Every project that has a home. They all stay on the page, so the ones that go can shrink away. */
  all: Placed[];
  /** What the search and the pickers leave. */
  shown: Placed[];
  /** Something is searched or picked, so turn to where that is. Without it the Earth drifts. */
  narrowed: boolean;
  picked: AnyProject | null;
  /** What somebody points at in the list or on the line. The rest steps back. */
  lit: AnyProject | string | null;
  onPick: (p: AnyProject) => void;
}

/** Wide enough to see a logo in. */
const FACE = 40;

/** Where a circle is, how big it has grown, and how fast it still grows. */
interface Now { at: Point; size: number; speed: number }

/** Every project as a circle on the real Earth, near the town it comes from. The bigger its number, the wider it is. */
export function WorldMap({ all, shown, narrowed, picked, lit, onPick }: Props) {
  const root = useRef<HTMLDivElement>(null);
  const circles = useRef(new Map<string, HTMLButtonElement>());
  const now = useRef(new Map<string, Now>());
  const calm = useRef(true);
  const [awake, setAwake] = useState(false);
  useEffect(() => {
    calm.current = matchMedia("(prefers-reduced-motion: reduce)").matches;
    setAwake(true);
  }, []);

  const many = shown.length > 40;
  const spots = useMemo(() => shown.map((p) => ({ at: p.home.at, width: widthOf(p.fact?.n, many) })), [shown, many]);
  const best = useMemo(() => (narrowed ? frame(spots) : null), [narrowed, spots]);
  const zoom = picked ? CLOSE : best?.zoom ?? 1;
  const places = useMemo(() => {
    // The picked one shows its face, even when it is only a dot.
    const sized = spots.map((s, i) => (shown[i].id === picked?.id ? { ...s, width: Math.max(FACE, s.width), held: true } : s));
    return new Map(spread(sized, zoom).map((at, i) => [shown[i].id, { at, width: sized[i].width, late: i }]));
  }, [spots, shown, zoom, picked]);

  const pointed = typeof lit === "object" ? lit : null;
  const aim = useMemo<Aim | null>(() => {
    const one = pointed ?? picked;
    const at = one && places.get(one.id)?.at;
    return at ? { at, zoom } : best;
  }, [pointed, picked, places, best, zoom]);

  const { canvas, failed, redraw, hold } = useEarth(aim, ({ centre, zoom, middle, ball }) => {
    root.current?.style.setProperty("--k", String((ball * 2) / BALL));
    let moving = false;
    for (const p of all) {
      const circle = circles.current.get(p.id);
      if (!circle) continue;
      const place = places.get(p.id);
      let is = now.current.get(p.id);
      if (!is) {
        if (!place) continue;
        // A little below nothing, so they come up one after another.
        now.current.set(p.id, (is = { at: place.at, size: calm.current ? 1 : -place.late * 0.05, speed: 0 }));
      }
      const goal = place ? 1 : 0;
      if (calm.current) {
        is.size = goal;
        if (place) is.at = place.at;
      } else {
        is.speed = (is.speed + (goal - is.size) * 0.05) * 0.78;
        is.size += is.speed;
        moving ||= Math.abs(goal - is.size) + Math.abs(is.speed) > 0.004;
        if (place) {
          // From nothing it starts where it belongs. Otherwise it slides there.
          if (is.size < 0.05) is.at = place.at;
          const [up, across] = [place.at[0] - is.at[0], turn(is.at[1], place.at[1])];
          is.at = [is.at[0] + up * 0.12, is.at[1] + across * 0.12];
          moving ||= Math.abs(up) + Math.abs(across) > 0.05;
        }
      }
      const spot = project(is.at, centre);
      const r = ball * zoom;
      // They shrink as they reach the edge, of the ball or of the lens you see it through.
      const turned = Math.sqrt(Math.max(0, Math.min(1, (spot.z - 0.03) * 1.6)));
      const inside = zoom > 1.02 ? Math.max(0, Math.min(1, (0.97 - Math.hypot(spot.x, spot.y) * zoom) * 12)) : 1;
      const size = Math.max(0, is.size) * turned * inside;
      circle.style.transform = `translate(-50%,-50%) translate(${middle + spot.x * r}px,${middle - spot.y * r}px) scale(${size})`;
      circle.style.visibility = size > 0.05 ? "visible" : "hidden";
    }
    return moving;
  }, 0.62);
  useEffect(redraw, [places, awake, redraw]);

  const on = pointed ?? picked;
  const isLit = (p: AnyProject) => (typeof lit === "string" ? p.topic === lit : !on || p.id === on.id);
  return (
    <div ref={root} className={cn("earth world-ball", zoom > 1.02 && "earth-near")} onPointerMove={() => hold()}>
      <canvas ref={canvas} className="earth-canvas" aria-hidden="true" />
      {failed && <div className="earth-flat" aria-hidden="true" />}
      <div className="earth-lens" aria-hidden="true" />
      {/* The list beside it says the same to people who use the keyboard or a screen reader. */}
      {awake && !failed && (
        <div className="spots" aria-hidden="true">
          {all.map((p) => {
            const width = places.get(p.id)?.width;
            return (
              <button
                key={p.id}
                ref={(el) => void (el ? circles.current.set(p.id, el) : circles.current.delete(p.id))}
                type="button"
                tabIndex={-1}
                className="spot"
                data-dim={!isLit(p) || undefined}
                data-on={p.id === on?.id || undefined}
                style={{ "--tone": lookOf(p.topic).tone, "--d": width ?? 13, zIndex: 100 - (width ?? 0), visibility: "hidden" } as CSSProperties}
                onClick={() => onPick(p)}
              >
                <span className="spot-circle">{width && width >= 20 ? <ProjectMark project={p} /> : null}</span>
                <span className="spot-name"><b>{p.title}</b>{p.fact ? `${p.fact.num} ${p.fact.unit}` : p.home.town ? `${p.home.town}, ${p.home.country}` : p.home.country}</span>
              </button>
            );
          })}
        </div>
      )}
    </div>
  );
}
