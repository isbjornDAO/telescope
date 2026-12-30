import { STORY_ART } from "@/components/stories/story-art-data";
import { STORIES, searchStories, type Story } from "@/lib/stories";
import Fuse from "fuse.js";

/** Rough points for the globe. Worldwide stories have no single place, so they are left out. */
const STORY_POINTS: Record<string, [lat: number, lon: number]> = {
  ember: [51.5, -0.1],
  ocf: [54, -2.5],
  emaps: [55.7, 12.6],
  watttime: [37.8, -122.3],
  pypsa: [52.5, 13.4],
  carbonplan: [36.5, -119.5],
  moana: [-41, 174],
  rfcx: [-3, -60],
  restor: [10, -84],
  map: [58.5, -93],
};

export function storyPoint(story: Story): [number, number] | undefined {
  return STORY_POINTS[story.id];
}

const MONTHS = ["Jan", "Feb", "Mar", "Apr", "May", "Jun", "Jul", "Aug", "Sep", "Oct", "Nov", "Dec"];

/** Only stories that name a month can sit on a timeline. A bare year is not a date. */
export function storyDate(story: Story): Date | undefined {
  const [, month, year] = /^([A-Z][a-z]{2}) (\d{4})$/.exec(story.when) ?? [];
  const index = MONTHS.indexOf(month);
  return index < 0 ? undefined : new Date(Number(year), index, 15);
}

/** A few drawings repeat an attribute. HTML keeps the first; as a picture file it would not open. */
function firstAttributes(svg: string): string {
  return svg.replace(/<[a-z][^>]*>/gi, (tag) => {
    const seen = new Set<string>();
    return tag.replace(/\s([\w:-]+)="[^"]*"/g, (attribute, name) => {
      if (seen.has(name)) return "";
      seen.add(name);
      return attribute;
    });
  });
}

export function artUrl(art: string): string {
  const body = firstAttributes(STORY_ART[art] ?? STORY_ART.ice);
  return `data:image/svg+xml,${encodeURIComponent(
    `<svg xmlns="http://www.w3.org/2000/svg" width="400" height="250" viewBox="0 0 400 250">${body}</svg>`
  )}`;
}

export const TOPIC_COLOR: Record<string, string> = {
  Energy: "#ffd36b",
  Oceans: "#7ad7ff",
  Forests: "#8fe3a2",
  Air: "#c9d6f5",
  Wildlife: "#ffb38a",
  "From the ice": "#d6f0fa",
};

const WORDS = STORIES.flatMap((story) => {
  const text = [story.head, story.dek, story.by, story.place, story.cat, ...story.body].join(" ").toLowerCase();
  return Array.from(new Set(text.match(/[a-z\u00c0-\u024f]{4,}/g) ?? [])).map((word) => ({ word, id: story.id }));
});
const fuse = new Fuse(WORDS, { keys: ["word"], threshold: 0.3, distance: 20, ignoreLocation: false, minMatchCharLength: 3 });

/** Exact search first. Only when that finds nothing, forgive typing mistakes. */
export function findStories(query: string, topic = "All"): { stories: Story[]; guessed: boolean } {
  const exact = searchStories(query, topic);
  const words = query.toLowerCase().split(/\s+/).filter(Boolean);
  if (exact.length || !words.length) return { stories: exact, guessed: false };

  const matches = words.map(
    (word) =>
      new Set(
        word.length < 4
          ? searchStories(word).map((s) => s.id)
          : [...searchStories(word).map((s) => s.id), ...fuse.search(word).map((r) => r.item.id)]
      )
  );
  const stories = searchStories("", topic).filter((s) => matches.every((ids) => ids.has(s.id)));
  return { stories, guessed: stories.length > 0 };
}
