"use client";

import { useEffect, useMemo, useRef, useState, type CSSProperties, type MouseEvent } from "react";
import { useEarth, type Aim } from "@/components/earth/use-earth";
import { ProjectMark, type AnyProject } from "@/components/projects/tile";
import { lookOf } from "@/components/projects/topics";
import { project, turn } from "@/lib/earth";
import { strengthOf } from "@/lib/impact-score";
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
  /** The middle of the country that was picked. The Earth goes there, with or without projects. */
  land?: Point;
  picked: AnyProject | null;
  /** What somebody points at in the list or on the line. The rest steps back. */
  lit: AnyProject | string | null;
  onPick: (p: AnyProject) => void;
}

/** Wide enough to see a logo in. */
const FACE = 40;
/** How far from a circle's edge a finger may land and still mean that circle. */
const REACH = 28;

/** Where a circle is, how big it has grown, and how fast it still grows. */
interface Now { at: Point; size: number; speed: number }

/** This many or fewer: all stay in sight when one is picked. */
const FEW = 12;
/** And this few have room for their names. */
const NAMED = 5;

/** Every project as a circle on the real Earth, near the town it comes from. The higher its score, the wider it is. */
export function WorldMap({ all, shown, narrowed, land, picked, lit, onPick }: Props) {
  const root = useRef<HTMLDivElement>(null);
  const circles = useRef(new Map<string, HTMLButtonElement>());
  const now = useRef(new Map<string, Now>());
  const calm = useRef(true);
  const [awake, setAwake] = useState(false);
  useEffect(() => {
    calm.current = matchMedia("(prefers-reduced-motion: reduce)").matches;
    setAwake(true);
  }, []);

  const spots = useMemo(() => shown.map((p) => ({ at: p.home.at, width: widthOf(strengthOf(p.fact), shown.length) })), [shown]);
  const best = useMemo(() => (narrowed ? frame(spots, land) : null), [narrowed, spots, land]);
  // A handful already stands close together, so picking one of them leaves the others in sight.
  const near = Boolean(land && spots.length <= FEW);
  const zoom = picked && !near ? CLOSE : best?.zoom ?? 1;
  const places = useMemo(() => {
    // The picked one shows its face, even when it is only a dot.
    const sized = spots.map((s, i) => (shown[i].id === picked?.id ? { ...s, width: Math.max(FACE, s.width), held: true } : s));
    return new Map(spread(sized, zoom).map((at, i) => [shown[i].id, { at, width: sized[i].width, late: i }]));
  }, [spots, shown, zoom, picked]);

  const pointed = typeof lit === "object" ? lit : null;
  const aim = useMemo<Aim | null>(() => {
    const one = pointed ?? picked;
    const at = one && places.get(one.id)?.at;
    return at && !near ? { at, zoom } : best;
  }, [pointed, picked, places, best, zoom, near]);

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
  }, 0.62, true);
  useEffect(redraw, [places, awake, redraw]);

  /** Where a finger went down, to tell a tap from a turn of the Earth. A mouse is exact and hits the circle itself. */
  const pressed = useRef<[x: number, y: number] | null>(null);
  /** Under a finger the circles are too small to hit, so a tap on the Earth picks the nearest one. */
  const pickNearest = (e: MouseEvent) => {
    const from = pressed.current;
    pressed.current = null;
    if (!from || Math.hypot(e.clientX - from[0], e.clientY - from[1]) > 8 || (e.target as Element).closest(".spot")) return;
    let nearest: AnyProject | null = null;
    let least = REACH;
    for (const p of shown) {
      const circle = circles.current.get(p.id);
      if (!circle || circle.style.visibility === "hidden") continue;
      const box = circle.getBoundingClientRect();
      const away = Math.hypot(e.clientX - box.x - box.width / 2, e.clientY - box.y - box.height / 2) - box.width / 2;
      if (away < least) [nearest, least] = [p, away];
    }
    if (nearest) onPick(nearest);
  };

  const on = pointed ?? picked;
  const isLit = (p: AnyProject) => (typeof lit === "string" ? p.topic === lit : !on || p.id === on.id);
  return (
    <div
      ref={root}
      className={cn("earth world-ball", zoom > 1.02 && "earth-near")}
      data-named={(narrowed && shown.length <= NAMED) || undefined}
      onPointerMove={() => hold()}
      onPointerDown={(e) => (pressed.current = e.pointerType === "mouse" ? null : [e.clientX, e.clientY])}
      onClick={pickNearest}
    >
      <canvas ref={canvas} className="earth-canvas" aria-hidden="true" />
      {failed && <div className="earth-flat" aria-hidden="true" />}
      <div className="earth-lens" aria-hidden="true" />
      <a className="earth-credit" href="https://science.nasa.gov/earth/earth-observatory/collections/blue-marble/" target="_blank" rel="noreferrer">NASA Blue Marble</a>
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
