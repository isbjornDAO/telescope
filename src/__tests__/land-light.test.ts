import { readFileSync } from "fs";
import { describe, expect, it } from "@jest/globals";
import { landLight, sunTime, sunWords } from "@/lib/land-light";

const wasm = readFileSync("public/blood/land.wasm");
const LONDON = [51.5, 0] as const;
const at = (iso: string) => Date.parse(iso);

/** A wall of high ground running north to south through the middle. */
const N = 32;
const ridge = Float32Array.from({ length: N * N }, (_, i) => (i % N === 16 ? 0.5 : 0));

describe("the light on the land", () => {
  it("asks the page for nothing", () => {
    expect(WebAssembly.Module.imports(new WebAssembly.Module(wasm))).toEqual([]);
  });

  it("knows where the sun is", async () => {
    const light = await landLight(wasm, ridge, N, 0.1, LONDON);
    expect(light(at("2026-06-21T12:02:00Z")).sunHeight).toBeCloseTo(0.882, 2);
    expect(light(at("2026-12-21T12:00:00Z")).sunHeight).toBeCloseTo(0.26, 2);
    expect(light(at("2026-12-21T00:00:00Z")).sunHeight).toBeLessThan(-0.5);
  });

  it("puts the shadow west of the ridge in the morning and east of it in the evening", async () => {
    const light = await landLight(wasm, ridge, N, 0.1, LONDON);
    const red = (iso: string, col: number) => light(at(iso)).rgb[(16 * N + col) * 3];
    expect(red("2026-03-20T07:30:00Z", 13)).toBeLessThan(red("2026-03-20T07:30:00Z", 25) * 0.8);
    expect(red("2026-03-20T16:45:00Z", 19)).toBeLessThan(red("2026-03-20T16:45:00Z", 6) * 0.8);
  });

  it("stays readable at night", async () => {
    const light = await landLight(wasm, ridge, N, 0.1, LONDON);
    const { rgb } = light(at("2026-12-21T00:00:00Z"));
    expect(Math.min(...Array.from(rgb))).toBeGreaterThan(0.08);
  });
});

it("tells the time by the sun", () => {
  expect(sunTime(at("2026-12-30T12:00:00Z"), 0)).toBe("12:00");
  expect(sunTime(at("2026-12-30T12:00:00Z"), -70)).toBe("07:20");
  expect(sunTime(at("2026-12-30T23:00:00Z"), 90)).toBe("05:00");
  expect([0.9, 0.1, -0.05, -0.6].map(sunWords)).toEqual(["daylight", "low sun", "twilight", "night"]);
});
