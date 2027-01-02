import { RAD } from "./earth";

/**
 * Sharper pictures for the part of the Earth you have zoomed in on: NASA's Blue Marble, 500 m to a dot, in tiles.
 * Free to use with a credit. Tiles go through /api/earth, so a visitor's browser asks NASA for nothing.
 */
export const TILE = 512;
export const LEVELS = [3, 4, 5] as const;
/** How many degrees one tile covers. */
export const degreesOf = (level: number) => 288 / 2 ** level;
/** How fine the sheet of the whole Earth is already, in degrees to a dot. */
const SHEET = 360 / 3072;

/** A block of tiles. `left` can be past the date line, and wraps. */
export interface Patch { level: number; left: number; top: number; cols: number; rows: number }

/** The tiles that cover what the lens shows, or none when the whole-Earth picture is sharp enough. `radius` is the ball in real dots, before zooming. */
export function patchFor([lat, lon]: [number, number], zoom: number, radius: number, most = 20): Patch | null {
  const perDot = 1 / (radius * zoom) / RAD;
  if (zoom <= 1.02 || perDot > SHEET * 0.9) return null;
  const half = Math.asin(Math.min(1, 1 / zoom)) / RAD + 0.5;
  const [low, high] = [Math.max(-90, lat - half), Math.min(90, lat + half)];
  // Close to a pole the lens sees every direction at once.
  const reach = Math.sin(half * RAD) / Math.cos(lat * RAD);
  if (Math.abs(lat) + half >= 88 || reach >= 1) return null;
  const wide = Math.asin(reach) / RAD;
  const wanted = LEVELS.find((level) => degreesOf(level) / TILE <= perDot * 1.25) ?? LEVELS[LEVELS.length - 1];
  for (let level: number = wanted; level >= LEVELS[0]; level--) {
    const size = degreesOf(level);
    const left = Math.floor((lon - wide + 180) / size);
    const top = Math.floor((90 - high) / size);
    const cols = Math.floor((lon + wide + 180) / size) - left + 1;
    const rows = Math.min(180 / size - 1, Math.floor((90 - low) / size)) - top + 1;
    if (cols * rows <= most) return { level, left, top, cols, rows };
  }
  return null;
}

/** Where a block lies on the flat sheet of the Earth, from 0 to 1: left, top, width, height. */
export function sheetOf({ level, left, top, cols, rows }: Patch): [number, number, number, number] {
  const size = degreesOf(level);
  return [(left * size) / 360, (top * size) / 180, (cols * size) / 360, (rows * size) / 180];
}

/** Only tiles that exist, so the address can ask NASA for nothing else. */
export function isTile(level: number, row: number, col: number): boolean {
  return (LEVELS as readonly number[]).includes(level) && Number.isInteger(row) && Number.isInteger(col) && row >= 0 && col >= 0 && row < 180 / degreesOf(level) && col < 360 / degreesOf(level);
}

/** Every tile of a block, with its place in it. */
export function tilesOf({ level, left, top, cols, rows }: Patch): { src: string; x: number; y: number }[] {
  const around = 360 / degreesOf(level);
  return Array.from({ length: cols * rows }, (_, i) => {
    const [x, y] = [i % cols, Math.floor(i / cols)];
    return { src: `/api/earth/${level}/${top + y}/${(((left + x) % around) + around) % around}`, x, y };
  });
}
