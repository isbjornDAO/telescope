import list from "./cams.json";
import { RAD, sunPoint } from "./earth";
import { sunWords } from "./land-light";
import type { Watch } from "./videos";

/** What light a channel wants: lava, badgers and the northern lights show after dark, the Earth when the sun is on it, the rest by day. */
export type Light = "dark" | "light" | "sunlit";

/**
 * A live channel: a camera that is always on, somewhere on Earth. Every one in `cams.json` may be shown on other
 * sites, because its owner says so in writing or keeps YouTube's own switch for it on. One whose owner asks to be
 * written to first stays out until they have said yes.
 */
export interface Cam {
  id: string;
  name: string;
  place: string;
  /** Who runs it, and their own page. */
  by: string;
  source: string;
  lat: number;
  lon: number;
  /** The clock there. The Earth from space has none. */
  zone?: string;
  best: Light;
  /** One of these four plays it: a YouTube video, whatever a YouTube channel has live, the owner's own frame, or a picture that is made again every ten minutes. */
  youtube?: string;
  channel?: string;
  frame?: string;
  picture?: string;
  /** The YouTube video whose still stands for it until somebody presses play, where the video that plays is not known here. */
  poster?: string;
}

export const CAMS = list as Cam[];
export const findCam = (id: string | null | undefined) => CAMS.find((c) => c.id === id);

const HALF_HOUR = 30 * 60_000;
const DAY = 24 * 60 * 60_000;
/** Six degrees under the horizon, where dusk ends and dawn begins. */
const DUSK = -0.105;

/** How high the sun stands over a place: 1 straight above, 0 on the horizon, below 0 under it. */
export function sunOver(lat: number, lon: number, at: number): number {
  const [sunLat, sunLon] = sunPoint(new Date(at));
  return Math.sin(lat * RAD) * Math.sin(sunLat * RAD) + Math.cos(lat * RAD) * Math.cos(sunLat * RAD) * Math.cos((lon - sunLon) * RAD);
}

/** Whether the light there is the light this channel wants. */
export function inLight(cam: Cam, at: number): boolean {
  const sun = sunOver(cam.lat, cam.lon, at);
  return cam.best === "dark" ? sun < DUSK : cam.best === "sunlit" ? sun > 0 : sun > DUSK;
}

/** "Night", "Twilight", "Low sun" or "Daylight" there. For the Earth, which side the satellite sees. */
export function skyWords(cam: Cam, at: number): string {
  const sun = sunOver(cam.lat, cam.lon, at);
  if (cam.best === "sunlit") return sun > 0 ? "Day side" : "Night side";
  const words = sunWords(sun);
  return words[0].toUpperCase() + words.slice(1);
}

/** The time on the clock there, or nothing where there is no clock or this browser does not know the place. */
export function clockThere(cam: Cam, at: number): string | null {
  if (!cam.zone) return null;
  try {
    return new Intl.DateTimeFormat("en-GB", { hour: "2-digit", minute: "2-digit", timeZone: cam.zone }).format(at);
  } catch {
    return null;
  }
}

/**
 * What the screen shows before anybody picks: a channel that has its light now, and another one every half hour.
 * Worked out from the clock alone, so everybody sees the same one at the same time.
 */
export function camNow(cams: Cam[], now: number): Cam | undefined {
  const lit = cams.filter((c) => inLight(c, now));
  const from = lit.length ? lit : cams;
  return from[Math.floor(now / HALF_HOUR) % from.length];
}

/** The next 24 hours of a channel, left to right: the sky over it, and the stretches that have its light. */
export interface Ahead {
  /** The sky's colours, as a CSS gradient. */
  sky: string;
  /** Each stretch as where it starts and how long it is, both as a part of the day from 0 to 1. */
  good: { at: number; for: number }[];
}

const STEPS = 72;
const SKY: [number, number[]][] = [
  [-0.3, [30, 42, 98]],
  [DUSK, [66, 60, 146]],
  [0, [222, 122, 78]],
  [0.12, [243, 194, 128]],
  [0.34, [110, 182, 236]],
];

/** The colour of the sky for how high the sun stands: night blue, dusk purple, a warm horizon, then day. */
export function skyColour(sun: number): string {
  const next = SKY.findIndex(([height]) => height > sun);
  if (next <= 0) return `rgb(${SKY[next === 0 ? 0 : SKY.length - 1][1].join(" ")})`;
  const [[lo, a], [hi, b]] = [SKY[next - 1], SKY[next]];
  const part = (sun - lo) / (hi - lo);
  return `rgb(${a.map((x, i) => Math.round(x + (b[i] - x) * part)).join(" ")})`;
}

export function ahead(cam: Cam, from: number): Ahead {
  const step = DAY / STEPS;
  const suns = Array.from({ length: STEPS + 1 }, (_, i) => sunOver(cam.lat, cam.lon, from + i * step));
  const good: Ahead["good"] = [];
  for (let i = 0; i < STEPS; i++) {
    if (!inLight(cam, from + (i + 0.5) * step)) continue;
    const last = good[good.length - 1];
    if (last && Math.abs(last.at + last.for - i / STEPS) < 1e-9) last.for += 1 / STEPS;
    else good.push({ at: i / STEPS, for: 1 / STEPS });
  }
  return { sky: `linear-gradient(90deg, ${suns.map((sun, i) => `${skyColour(sun)} ${((i / STEPS) * 100).toFixed(1)}%`).join(", ")})`, good };
}

/** The round hours to print over the next 24, every six, as where each falls from 0 to 1. */
export function hoursAhead(from: number): { at: number; label: string }[] {
  const clock = new Intl.DateTimeFormat("en-GB", { hour: "2-digit", minute: "2-digit" });
  const first = new Date(from);
  first.setMinutes(0, 0, 0);
  const marks: { at: number; label: string }[] = [];
  for (let hour = first.getTime(); hour < from + DAY; hour += 60 * 60_000) {
    const at = (hour - from) / DAY;
    // Not so near either end that it sits under "Now" or runs off the line.
    if (new Date(hour).getHours() % 6 === 0 && at > 0.2 && at < 0.94) marks.push({ at, label: clock.format(hour) });
  }
  return marks;
}

/** A channel as something the screen can play, like a video or a live event. */
export const watchCam = (cam: Cam): Watch => ({ id: cam.id, channel: "live", url: null, title: cam.name, by: cam.by, threadId: null, replies: 0, at: null, cam });

/** What goes in the frame once somebody has pressed play. It starts without sound, so it plays at once on a phone too. */
export function frameOf(cam: Cam): string | null {
  const play = "autoplay=1&mute=1&playsinline=1";
  if (cam.youtube) return `https://www.youtube-nocookie.com/embed/${cam.youtube}?${play}`;
  if (cam.channel) return `https://www.youtube-nocookie.com/embed/live_stream?channel=${cam.channel}&${play}`;
  return cam.frame ?? null;
}

/**
 * Its picture, sent through Telescope, so a visitor's browser asks the camera's own site for nothing until they
 * press play. The Earth's is new every ten minutes, so its address changes with the clock.
 */
export function pictureOf(cam: Cam, big = false, now = 0): string {
  const ask = [big && "size=big", cam.picture && `t=${Math.floor(now / 600_000)}`].filter(Boolean).join("&");
  return `/api/cams/${cam.id}/picture${ask ? `?${ask}` : ""}`;
}

/** Where that picture really is, the best one first. Built from the list above, never from what a browser sends. */
export function stillsOf(cam: Cam, big: boolean): string[] {
  if (cam.picture) return (big ? ["1808x1808", "678x678"] : ["678x678", "1808x1808"]).map((size) => `${cam.picture}${size}.jpg`);
  const id = cam.youtube ?? cam.poster;
  if (!id) return [];
  // The two shapes of YouTube still that have no black bars. A stream that is on has its own, a video only the plain ones.
  const names = big ? ["maxresdefault_live", "maxresdefault", "mqdefault_live", "mqdefault"] : ["mqdefault_live", "mqdefault"];
  return names.map((name) => `https://i.ytimg.com/vi/${id}/${name}.jpg`);
}
