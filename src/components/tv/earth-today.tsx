/* eslint-disable @next/next/no-img-element */
"use client";

import { useEffect, useState } from "react";
import { earthToday } from "@/lib/tv";

const CLOCK = new Intl.DateTimeFormat("en-GB", { weekday: "short", hour: "2-digit", minute: "2-digit" });
/** Every picture shows this long, and the newest one longer. */
const BEAT = 180;
const REST = 4_000;

/** The Earth turning from twelve hours ago to now. Each picture joins in once it is here, and a missing one is left out. */
export function EarthToday({ small }: { small: boolean }) {
  const [pictures, setPictures] = useState(() => earthToday(Date.now(), small ? 678 : 1808));
  const [here, setHere] = useState<Record<string, boolean>>({});
  const [at, setAt] = useState(0);
  const ready = pictures.filter((p) => here[p.src]);
  const count = ready.length;
  const shown = count ? ready[Math.min(at, count - 1)] : undefined;

  useEffect(() => {
    if (count < 2 || matchMedia("(prefers-reduced-motion: reduce)").matches) return;
    const last = at >= count - 1;
    const timer = setTimeout(() => setAt(last ? 0 : at + 1), last ? REST : BEAT);
    return () => clearTimeout(timer);
  }, [at, count]);

  // With less motion it rests on the newest picture.
  useEffect(() => {
    if (count && matchMedia("(prefers-reduced-motion: reduce)").matches) setAt(count - 1);
  }, [count]);

  // NOAA has a newer one every ten minutes.
  useEffect(() => {
    const timer = setInterval(() => setPictures(earthToday(Date.now(), small ? 678 : 1808)), 10 * 60_000);
    return () => clearInterval(timer);
  }, [small]);

  return (
    <div className="telly-earth" data-shows={shown ? "" : undefined}>
      {pictures.map(({ src }) => (
        <img key={src} src={src} alt="" data-now={src === shown?.src || undefined} onLoad={() => setHere((all) => ({ ...all, [src]: true }))} />
      ))}
      {shown && <time dateTime={new Date(shown.at).toISOString()}>{CLOCK.format(shown.at)}</time>}
    </div>
  );
}
