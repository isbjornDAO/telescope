/** The light on a piece of land. The work happens in `blood/land/land.blood`, built to `public/blood/land.wasm`. */
export const LAND_WASM = "/blood/land.wasm";

interface Exports {
  memory: WebAssembly.Memory;
  __wasm_call_ctors(): void;
  blood_alloc(size: number, align: number): number;
  land_light(up: number, upLength: number, n: number, cell: number, lat: number, lon: number, unix: number, line: number, lineLength: number, rgb: number, rgbLength: number): number;
}

export interface Light {
  /** Three numbers a point: the colour of the light there, for this moment. */
  rgb: Float32Array;
  /** 1 overhead, 0 on the horizon, below 0 at night. */
  sunHeight: number;
}

/** `up` is `n` by `n` heights, north to south, `cell` apart, in the same unit. */
export async function landLight(wasm: BufferSource, up: Float32Array, n: number, cell: number, [lat, lon]: readonly [number, number]): Promise<(when: number) => Light> {
  const { instance } = await WebAssembly.instantiate(wasm, {});
  const land = instance.exports as unknown as Exports;
  land.__wasm_call_ctors();
  const points = n * n;
  const room = (count: number) => {
    const at = land.blood_alloc(count * 4, 16) >>> 0;
    if (!at) throw new Error("No memory for the land");
    return at;
  };
  const [heights, line, rgb] = [room(points), room(points), room(points * 3)];
  new Float32Array(land.memory.buffer, heights, points).set(up);
  return (when) => {
    const sunHeight = land.land_light(heights, points, n, cell, lat, lon, when / 1000, line, points, rgb, points * 3);
    return { sunHeight, rgb: new Float32Array(land.memory.buffer, rgb, points * 3) };
  };
}

/** The hour by the sun at a place: 12:00 is when it stands highest, give or take a few minutes. */
export function sunTime(when: number, lon: number): string {
  const minutes = Math.floor((((when / 60000 + lon * 4) % 1440) + 1440) % 1440);
  return `${String(Math.floor(minutes / 60)).padStart(2, "0")}:${String(minutes % 60).padStart(2, "0")}`;
}

export const sunWords = (height: number): string => (height > 0.35 ? "daylight" : height > 0.02 ? "low sun" : height > -0.14 ? "twilight" : "night");

const mix = (a: number[], b: number[], t: number) => a.map((x, i) => Math.round(x + (b[i] - x) * t));
const part = (lo: number, hi: number, x: number) => Math.min(1, Math.max(0, (x - lo) / (hi - lo)));
const SKY = { night: [[11, 18, 51], [36, 59, 106]], low: [[44, 48, 112], [214, 118, 70]], day: [[37, 96, 163], [72, 150, 196]] };

/** The sky behind a place, top to bottom, for how high the sun stands there. */
export function skyBehind(height: number): string {
  const [top, low] = [0, 1].map((i) => `rgb(${mix(mix(SKY.night[i], SKY.low[i], part(-0.2, 0, height)), SKY.day[i], part(0.04, 0.32, height)).join(" ")})`);
  return `linear-gradient(${top}, ${low})`;
}
