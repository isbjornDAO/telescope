/** Pure sums for the Earth on the homepage. Angles in and out are degrees. */
export const RAD = Math.PI / 180;

/** Where the sun is overhead right now, close enough for day and night (about a degree). */
export function sunPoint(now: Date): [lat: number, lon: number] {
  const yearStart = Date.UTC(now.getUTCFullYear(), 0, 1);
  const day = (now.getTime() - yearStart) / 86_400_000;
  const hours = now.getUTCHours() + now.getUTCMinutes() / 60;
  return [-23.44 * Math.cos(((day + 10) * 2 * Math.PI) / 365.25), 180 - hours * 15];
}

/** A place on the ball as seen from above `centre`: x right, y up, z towards you, on a ball of radius 1. */
export function project(point: [number, number], centre: [number, number]): { x: number; y: number; z: number } {
  const lat = point[0] * RAD;
  const lon = (point[1] - centre[1]) * RAD;
  const tilt = centre[0] * RAD;
  const across = Math.cos(lat) * Math.cos(lon);
  return {
    x: Math.cos(lat) * Math.sin(lon),
    y: Math.sin(lat) * Math.cos(tilt) - across * Math.sin(tilt),
    z: Math.sin(lat) * Math.sin(tilt) + across * Math.cos(tilt),
  };
}

/** The short way round from one longitude to another. */
export function turn(from: number, to: number): number {
  return ((((to - from) % 360) + 540) % 360) - 180;
}
