import list from "./tv.json";

/** One film on the TV. All of it is footage the site may show, in its own player: docs/tv.md has where each comes from. */
export interface Film {
  title: string;
  place: string;
  when?: string;
  /** Who filmed it. */
  by: string;
  /** Its own page, where the licence is. */
  page: string;
  /** Empty for the Earth, which is drawn from pictures. */
  src: string;
  /** A lighter copy, for phones. */
  small?: string;
  /** The part of a long film that plays, in seconds. */
  from?: number;
  to?: number;
  /** How long it has the channel, in seconds. */
  lasts: number;
  /** Its picture, in public/tv. */
  still: string;
  /** Where to look in the still when the guide crops it to a window: from the left. */
  look?: string;
  /** Filmed beside an aircraft engine, so it plays softly. */
  loud?: boolean;
}
export interface Channel { id: string; title: string; films: Film[] }

export const CHANNELS: Channel[] = list.channels;
export const stillOf = (film: Film) => `/tv/${film.still}.webp`;
export const channelAt = (id: string | null) => Math.max(0, CHANNELS.findIndex((c) => c.id === id));
/** One up from the last is the first. */
export const beside = (at: number, by: number) => (at + by + CHANNELS.length) % CHANNELS.length;

export interface OnAir { film: Film; /** How far in, in seconds. */ at: number; /** When the next one starts. */ ends: number; next: Film }

/** Each channel plays its films in turn, worked out from the clock alone, so everybody sees the same thing at the same time. */
export function onAir({ films }: Channel, now = Date.now()): OnAir {
  let at = (now / 1000) % films.reduce((all, f) => all + f.lasts, 0);
  let i = 0;
  while (at >= films[i].lasts) at -= films[i++].lasts;
  return { film: films[i], at, ends: now + (films[i].lasts - at) * 1000, next: films[(i + 1) % films.length] };
}

const TEN = 600_000;
/** NOAA puts a new picture of the whole Earth up every ten minutes, some twenty minutes after it was taken. */
const LATE = 3 * TEN;
const two = (n: number, size = 2) => String(n).padStart(size, "0");

/** The Earth over the last twelve hours, oldest first: one picture for every half hour. */
export function earthToday(now = Date.now(), size: 678 | 1808 = 1808): { at: number; src: string }[] {
  const last = Math.floor((now - LATE) / TEN) * TEN;
  return Array.from({ length: 25 }, (_, i) => {
    const at = last - (24 - i) * 3 * TEN;
    const d = new Date(at);
    const day = Math.floor((at - Date.UTC(d.getUTCFullYear(), 0, 1)) / 86_400_000) + 1;
    const name = `${d.getUTCFullYear()}${two(day, 3)}${two(d.getUTCHours())}${two(d.getUTCMinutes())}`;
    return { at, src: `https://cdn.star.nesdis.noaa.gov/GOES18/ABI/FD/GEOCOLOR/${name}_GOES18-ABI-FD-GEOCOLOR-${size}x${size}.jpg` };
  });
}
