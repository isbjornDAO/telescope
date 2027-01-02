import { existsSync } from "fs";
import { join } from "path";
import { project, sunPoint, turn } from "@/lib/earth";
import { SIGHTINGS, satThumb, satUrl } from "@/lib/sightings";
import { STORIES } from "@/lib/stories";

describe("the Earth", () => {
  it("puts the centre in the middle and hides the far side", () => {
    const middle = project([40, -100], [40, -100]);
    expect(middle.x).toBeCloseTo(0);
    expect(middle.y).toBeCloseTo(0);
    expect(middle.z).toBeCloseTo(1);
    expect(project([-40, 80], [40, -100]).z).toBeCloseTo(-1);
    expect(project([90, 0], [0, 0]).y).toBeCloseTo(1);
    expect(project([0, 30], [0, 0]).x).toBeGreaterThan(0);
  });

  it("knows where the sun is", () => {
    const june = sunPoint(new Date("2026-06-21T12:00:00Z"));
    expect(june[0]).toBeGreaterThan(23);
    expect(Math.abs(june[1])).toBeLessThan(1);
    expect(sunPoint(new Date("2026-12-21T00:00:00Z"))[0]).toBeLessThan(-23);
  });

  it("turns the short way", () => {
    expect(turn(170, -170)).toBe(20);
    expect(turn(-170, 170)).toBe(-20);
  });

  it("has a dated photo for every story", () => {
    for (const { id } of STORIES) {
      expect(SIGHTINGS[id]?.date).toMatch(/^\d{4}-\d{2}-\d{2}$/);
      expect(existsSync(join(process.cwd(), "public", satUrl(id)))).toBe(true);
      expect(existsSync(join(process.cwd(), "public", satThumb(id)))).toBe(true); // the small copy, for its row in Stories
    }
  });
});
