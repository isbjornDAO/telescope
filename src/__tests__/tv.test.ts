import { existsSync, readFileSync } from "fs";
import { join } from "path";
import { beside, channelAt, CHANNELS, earthToday, onAir, type Channel, type Film } from "@/lib/tv";

const film = (title: string, lasts: number): Film => ({ title, lasts, place: "", by: "", page: "", src: "x", still: "x" });
const channel: Channel = { id: "test", title: "Test", films: [film("a", 60), film("b", 30)] };
const films = CHANNELS.flatMap((c) => c.films);

describe("what is on", () => {
  it("comes from the clock alone, and goes round", () => {
    expect(onAir(channel, 0)).toMatchObject({ film: { title: "a" }, at: 0, ends: 60_000, next: { title: "b" } });
    expect(onAir(channel, 75_000)).toMatchObject({ film: { title: "b" }, at: 15, ends: 90_000, next: { title: "a" } });
    expect(onAir(channel, 90_000)).toMatchObject({ film: { title: "a" }, at: 0 });
  });

  it("finds a channel by its name, and the first one for a name it does not know", () => {
    expect(CHANNELS[channelAt("ice")].id).toBe("ice");
    expect(channelAt("nothing")).toBe(0);
    expect(channelAt(null)).toBe(0);
    expect(beside(0, -1)).toBe(CHANNELS.length - 1);
    expect(beside(CHANNELS.length - 1, 1)).toBe(0);
  });
});

describe("the films", () => {
  it("are real files the site may play, never another site's player", () => {
    for (const { src, small } of films) for (const url of [src, small]) if (url) expect(url).toMatch(/^https:\/\/[^?#]+\.(mp4|webm)$/);
    expect(JSON.stringify(CHANNELS)).not.toMatch(/youtube\.com|youtu\.be|vimeo/);
  });

  it("each have a picture, and their own page on the list of sources", () => {
    const sources = readFileSync(join(process.cwd(), "docs/tv.md"), "utf8");
    for (const f of films) {
      expect(existsSync(join(process.cwd(), "public/tv", `${f.still}.webp`))).toBe(true);
      expect(sources).toContain(f.page);
      expect(f.lasts).toBeGreaterThan(0);
      if (f.to) expect(f.to - (f.from ?? 0)).toBe(f.lasts);
    }
  });
});

it("asks NOAA for the Earth by day of the year, every half hour up to one that is surely there", () => {
  const pictures = earthToday(Date.UTC(2027, 0, 2, 11, 25), 678);
  expect(pictures).toHaveLength(25);
  expect(pictures[24].src).toBe("https://cdn.star.nesdis.noaa.gov/GOES18/ABI/FD/GEOCOLOR/20270021050_GOES18-ABI-FD-GEOCOLOR-678x678.jpg");
  expect(pictures[0].src).toContain("/20270012250_");
});
