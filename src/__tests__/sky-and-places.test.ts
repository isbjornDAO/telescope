import { existsSync } from "fs";
import { join } from "path";
import { reliefOf, sceneUrl, seriesOf, stretchOf } from "@/lib/places";
import { SIGHTINGS } from "@/lib/sightings";
import { FIRST_LOOK, TIME_KEY, skyAt, themeOf, timeOfDay } from "@/lib/sky-time";
import { STORIES } from "@/lib/stories";

const file = (path: string) => existsSync(join(process.cwd(), "public", path));
const brightness = (colour: string) => {
  const [r, g, b] = colour.match(/\d+/g)!.map((v) => {
    const c = Number(v) / 255;
    return c <= 0.04045 ? c / 12.92 : ((c + 0.055) / 1.055) ** 2.4;
  });
  return 0.2126 * r + 0.7152 * g + 0.0722 * b;
};

describe("the sky", () => {
  it("has stars at night and none at noon", () => {
    expect(Number(skyAt(1)["--sky-stars"])).toBe(1);
    expect(Number(skyAt(12)["--sky-stars"])).toBe(0);
  });

  it("dims the hills at night and warms them at dusk", () => {
    expect(Number(skyAt(23)["--sky-light"])).toBeLessThan(Number(skyAt(12)["--sky-light"]));
    for (const h of [6.25, 7, 17.5, 18.5]) expect(Number(skyAt(h)["--sky-warm"])).toBeGreaterThan(0.8);
    expect(Number(skyAt(12)["--sky-warm"])).toBe(0);
  });

  it("joins up at midnight", () => expect(skyAt(24)).toEqual(skyAt(0)));

  it("keeps white words readable on the top and the middle of the sky all day", () => {
    for (let h = 0; h < 24; h += 0.25)
      for (const band of ["--sky-top", "--sky-middle"] as const)
        expect(1.05 / (brightness(skyAt(h)[band]) + 0.05)).toBeGreaterThan(4.5);
    for (const h of [6.25, 7.25, 17.5, 18.75])
      expect(1.05 / (brightness(skyAt(h)["--sky-low"]) + 0.05)).toBeGreaterThan(4.3);
  });

  it("never turns grey on the way between blue and orange", () => {
    for (let h = 0; h < 24; h += 0.25)
      for (const band of ["--sky-top", "--sky-middle", "--sky-low"] as const) {
        const parts = skyAt(h)[band].match(/\d+/g)!.map(Number);
        expect((Math.max(...parts) - Math.min(...parts)) / Math.max(...parts)).toBeGreaterThan(0.25);
      }
  });
});

describe("the page follows the clock", () => {
  it("knows the parts of the day", () => {
    expect([3, 6, 7.9, 8, 12, 17, 19.4, 19.5, 23.9].map(timeOfDay)).toEqual(["night", "dawn", "dawn", "day", "day", "dusk", "dusk", "night", "night"]);
  });
  it("paints the same look first as it settles on", () => {
    for (let h = 0; h < 24; h += 0.5) {
      const root = { dataset: {} as Record<string, string> };
      const saved: Record<string, string> = {};
      const Clock = function () { return { getHours: () => Math.floor(h), getMinutes: () => (h % 1) * 60 }; };
      new Function("document", "localStorage", "Date", FIRST_LOOK)({ documentElement: root }, { setItem: (k: string, v: string) => (saved[k] = v) }, Clock);
      expect(root.dataset.time).toBe(timeOfDay(h));
      expect(saved[TIME_KEY]).toBe(themeOf(timeOfDay(h)));
    }
  });
});

describe("places", () => {
  it("has a full photo, a landscape and an ordered timelapse for the stories that show them", () => {
    for (const { id } of STORIES) {
      expect(sceneUrl(id)).toMatch(/^https:\/\/sentinel-cogs\..*TCI\.tif$/);
      expect(sceneUrl(id)).toContain(SIGHTINGS[id].date.replace(/-/g, ""));
      expect(file(`sat/land/${id}.png`) && file(`sat/land/${id}.webp`)).toBe(true);
      const dates = seriesOf(id).map((f) => f.date);
      expect(dates).toEqual([...dates].sort());
      for (const f of seriesOf(id)) expect(file(f.url)).toBe(true);
    }
  });

  it("stretches flat land, but not mountains, and never past 20 times", () => {
    expect(stretchOf(3175)).toBe(1.5);
    expect(stretchOf(434)).toBe(6);
    expect(stretchOf(13)).toBe(20);
    expect(stretchOf(reliefOf("coral"))).toBe(1);
  });
});
