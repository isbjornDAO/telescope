import { project, RAD } from "./earth";

/** Pure sums for the map of projects. Places are degrees, widths are pixels on a ball BALL pixels wide. */
export type Point = [lat: number, lon: number];
export interface Spot { at: Point; width: number; /** It stays exactly where it is, and the others make room. */ held?: boolean }

export const BALL = 520;
/** How far in it goes for one project. */
export const CLOSE = 3.2;
/** And at most, for one small country. Its circles need the room, or they end up in the next one. */
const CLOSEST = 4.6;

/** A higher score is a wider circle. Without a number it is the smallest. The fewer there are, the more room each gets, until all show their face. */
export function widthOf(score: number | undefined, howMany: number): number {
  const [least, most] = howMany > 40 ? [7, 28] : howMany > 12 ? [14, 50] : [34, 66];
  return score ? Math.round(least + 1 + ((most - least - 1) * score) / 100) : least;
}

const ball = ([lat, lon]: Point) => [Math.cos(lat * RAD) * Math.cos(lon * RAD), Math.cos(lat * RAD) * Math.sin(lon * RAD), Math.sin(lat * RAD)];
const length = (v: number[]) => Math.hypot(v[0], v[1], v[2]);

/** Slides circles apart until none covers another, each as near its own town as it can stay. */
export function spread(spots: Spot[], zoom = 1): Point[] {
  const homes = spots.map((s) => ball(s.at));
  // Two in one town would push each other nowhere, so each starts a hair to its own side.
  const at = homes.map((h, i) => {
    if (spots[i].held) return [...h];
    const turned = i * 2.4;
    return [h[0] + Math.cos(turned) * 1e-3, h[1] + Math.sin(turned) * 1e-3, h[2] + Math.cos(turned * 1.7) * 1e-3];
  });
  const half = spots.map((s) => (s.width / (BALL * zoom)) * 1.06);
  const gap = (a: number[], b: number[]) => [a[0] - b[0], a[1] - b[1], a[2] - b[2]];
  // Only neighbours can ever touch, so the far side of the world is left out once.
  const pairs = homes.flatMap((h, i) => homes.flatMap((g, j) => (j > i && length(gap(h, g)) < 0.7 ? [[i, j]] : [])));
  const ROUNDS = 120;
  for (let round = 0; round < ROUNDS; round++) {
    // Towns pull less and less, and the last rounds only push.
    const pull = Math.max(0, 0.05 * (1 - round / (ROUNDS - 30)));
    for (const [i, j] of pairs) {
      const apart = gap(at[i], at[j]);
      const far = length(apart);
      const need = half[i] + half[j];
      if (far >= need) continue;
      const push = (need - far) / far;
      // The smaller one gives way more.
      const gives = spots[i].held ? 0 : spots[j].held ? 1 : spots[j].width / (spots[i].width + spots[j].width);
      for (let k = 0; k < 3; k++) {
        at[i][k] += apart[k] * push * gives;
        at[j][k] -= apart[k] * push * (1 - gives);
      }
    }
    at.forEach((v, i) => {
      for (let k = 0; k < 3; k++) v[k] += (homes[i][k] - v[k]) * pull;
      const long = length(v);
      for (let k = 0; k < 3; k++) v[k] /= long;
    });
  }
  return at.map((v) => [Math.asin(v[2]) / RAD, Math.atan2(v[1], v[0]) / RAD]);
}

/** Where to turn the Earth so that the most circle faces you. */
function faceTo(spots: Spot[]): Point {
  let best: Point = [30, -40];
  let most = 0;
  for (const lat of [-15, 5, 22, 36])
    for (let lon = -180; lon < 180; lon += 10) {
      const seen = spots.reduce((sum, s) => {
        const { z } = project(s.at, [lat, lon]);
        return z > 0.3 ? sum + s.width * z : sum;
      }, 0);
      if (seen > most + 1e-6) [best, most] = [[lat, lon], seen];
    }
  return best;
}

/** How to look at these: close in on one country, or the best side of the whole Earth. With nothing to show it goes to `land`, the middle of the country that was asked for. */
export function frame(spots: Spot[], land?: Point): { at: Point; zoom: number } {
  if (!spots.length && land) return { at: land, zoom: CLOSE };
  const sum = spots.map((s) => ball(s.at)).reduce((a, b) => a.map((n, k) => n + b[k]), [0, 0, 0]);
  const long = length(sum) || 1;
  const middle: Point = [Math.asin(sum[2] / long) / RAD, Math.atan2(sum[1], sum[0]) / RAD];
  const reach = Math.max(0, ...spots.map((s) => Math.acos(Math.min(1, project(s.at, middle).z)) / RAD));
  if (!spots.length || reach > 32) return { at: faceTo(spots), zoom: 1 };
  return { at: middle, zoom: Math.min(CLOSEST, Math.max(1, 0.8 / Math.sin((reach + 7) * RAD))) };
}
