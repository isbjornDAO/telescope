import { existsSync } from "fs";
import { join } from "path";
import { reliefOf, sceneUrl, seriesOf, stretchOf } from "@/lib/places";
import { SIGHTINGS } from "@/lib/sightings";
import { skyAt } from "@/lib/sky-time";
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
    expect(Number(skyAt(18.5)["--sky-warm"])).toBeGreaterThan(0.4);
    expect(Number(skyAt(12)["--sky-warm"])).toBe(0);
  });

  it("joins up at midnight", () => expect(skyAt(24)).toEqual(skyAt(0)));

  it("keeps white words readable on the top of the sky all day", () => {
    for (let h = 0; h < 24; h += 0.25)
      expect(1.05 / (brightness(skyAt(h)["--sky-top"]) + 0.05)).toBeGreaterThan(4.5);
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
