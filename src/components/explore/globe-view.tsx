"use client";

import { useEffect, useMemo, useRef, useState } from "react";
import Link from "next/link";
import createGlobe from "cobe";
import { StoryArt } from "@/components/stories/story-art";
import { StoryMeta } from "@/components/stories/story-row";
import { storyPoint, TOPIC_COLOR } from "@/lib/explore/stories";
import type { Story } from "@/lib/stories";

const RAD = Math.PI / 180;
const clamp = (v: number, lo: number, hi: number) => Math.max(lo, Math.min(hi, v));

export default function GlobeView({ stories }: { stories: Story[] }) {
  const placed = useMemo(() => stories.filter(storyPoint), [stories]);
  const [current, setCurrent] = useState(0);
  const [failed, setFailed] = useState(false);
  const canvas = useRef<HTMLCanvasElement>(null);
  const pins = useRef<(HTMLButtonElement | null)[]>([]);
  const view = useRef({ phi: 0, theta: 0.3, to: null as [number, number] | null, holdUntil: 0 });

  const aim = (index: number) => {
    const point = placed[index] && storyPoint(placed[index]);
    if (!point) return;
    setCurrent(index);
    const v = view.current;
    const turn = -point[1] * RAD - Math.PI / 2;
    v.to = [turn + Math.round((v.phi - turn) / (2 * Math.PI)) * 2 * Math.PI, clamp(point[0] * RAD, -0.6, 0.8)];
  };

  useEffect(() => aim(0), [placed]); // eslint-disable-line react-hooks/exhaustive-deps

  useEffect(() => {
    const c = canvas.current;
    if (!c) return;
    const calm = matchMedia("(prefers-reduced-motion: reduce)").matches;
    const v = view.current;
    const size = () => c.offsetWidth;
    let frame = 0;
    let drag: [number, number, number, number] | null = null;
    let globe: ReturnType<typeof createGlobe>;
    try {
      globe = createGlobe(c, {
        devicePixelRatio: Math.min(2, devicePixelRatio),
        width: size() * 2,
        height: size() * 2,
        phi: v.phi,
        theta: v.theta,
        dark: 0,
        diffuse: 1.1,
        mapSamples: 16000,
        mapBrightness: 5,
        baseColor: [0.45, 0.78, 1],
        markerColor: [1, 1, 1],
        glowColor: [0.25, 0.5, 0.9],
        markers: [],
      });
    } catch {
      setFailed(true);
      return;
    }

    const tick = () => {
      if (v.to && !drag) {
        const ease = calm ? 1 : 0.07;
        v.phi += (v.to[0] - v.phi) * ease;
        v.theta += (v.to[1] - v.theta) * ease;
      }
      globe.update({ phi: v.phi, theta: v.theta, width: size() * 2, height: size() * 2 });
      const r = size() * 0.4;
      placed.forEach((story, i) => {
        const pin = pins.current[i];
        const point = storyPoint(story);
        if (!pin || !point) return;
        const lat = point[0] * RAD;
        const lon = point[1] * RAD + v.phi + Math.PI / 2;
        const x = Math.cos(lat) * Math.sin(lon);
        const z = Math.cos(lat) * Math.cos(lon);
        const y = Math.sin(lat);
        const up = y * Math.cos(v.theta) - z * Math.sin(v.theta);
        const near = y * Math.sin(v.theta) + z * Math.cos(v.theta);
        pin.style.transform = `translate(-50%, -50%) translate(${size() / 2 + x * r}px, ${size() / 2 - up * r}px)`;
        pin.style.visibility = near > 0.08 ? "visible" : "hidden";
      });
      frame = requestAnimationFrame(tick);
    };

    const down = (e: PointerEvent) => {
      drag = [e.clientX, e.clientY, v.phi, v.theta];
      v.to = null;
      c.setPointerCapture(e.pointerId);
    };
    const move = (e: PointerEvent) => {
      if (!drag) return;
      v.phi = drag[2] + (e.clientX - drag[0]) / 180;
      v.theta = clamp(drag[3] + (e.clientY - drag[1]) / 220, -0.9, 0.9);
    };
    const up = () => (drag = null);
    c.addEventListener("pointerdown", down);
    c.addEventListener("pointermove", move);
    c.addEventListener("pointerup", up);
    c.addEventListener("pointercancel", up);
    tick();
    return () => {
      cancelAnimationFrame(frame);
      globe.destroy();
      c.removeEventListener("pointerdown", down);
      c.removeEventListener("pointermove", move);
      c.removeEventListener("pointerup", up);
      c.removeEventListener("pointercancel", up);
    };
  }, [placed]);

  const story = placed[current] ?? placed[0];
  const worldwide = stories.length - placed.length;
  if (failed) return <p className="p-10 text-center text-sm">This browser can&apos;t draw the globe. The list has every story.</p>;

  return (
    <div className="bg-[#10275a] text-white p-3 sm:p-4 space-y-3">
      <div className="relative mx-auto w-full max-w-[520px] aspect-square overflow-hidden">
        {/* Up and down still scrolls the page on a phone; sideways turns the globe. */}
        <canvas ref={canvas} className="h-full w-full cursor-grab touch-pan-y active:cursor-grabbing" aria-hidden="true" />
        {placed.map((s, i) => (
          <button
            key={s.id}
            ref={(el) => {
              pins.current[i] = el;
            }}
            type="button"
            aria-label={s.head}
            aria-pressed={s === story}
            onClick={() => aim(i)}
            className="absolute left-0 top-0 grid h-10 w-10 place-items-center"
          >
            <span
              className={`rounded-full border-2 border-[#0e1c26] ring-2 ring-white ${s === story ? "h-6 w-6" : "h-4 w-4"}`}
              style={{ background: TOPIC_COLOR[s.cat] }}
            />
          </button>
        ))}
      </div>
      {story ? (
        <div className="mx-auto flex max-w-[620px] items-stretch gap-2">
          <Link
            href={`/stories/${story.id}`}
            className="flex min-w-0 flex-1 items-center gap-3 rounded border border-zinc-300 bg-white p-2.5 text-zinc-900 hover:bg-sky-50"
          >
            <StoryArt art={story.art} className="h-16 w-24 shrink-0" />
            <span className="min-w-0">
              <span className="[&_b]:!text-[#1d6d99] [&>span]:!text-zinc-600"><StoryMeta story={story} /></span>
              <span className="block text-sm font-bold leading-snug">{story.head}</span>
            </span>
          </Link>
          {placed.length > 1 && (
            <button
              type="button"
              onClick={() => aim((placed.indexOf(story) + 1) % placed.length)}
              className="retro-btn retro-btn-gray px-3 text-xs"
            >
              Next
            </button>
          )}
        </div>
      ) : null}
      {worldwide > 0 && (
        <p className="mx-auto text-center text-xs text-sky-100">
          {worldwide === 1 ? "1 story is" : `${worldwide} stories are`} worldwide, so {worldwide === 1 ? "it has" : "they have"} no pin. Find {worldwide === 1 ? "it" : "them"} in the list.
        </p>
      )}
    </div>
  );
}
