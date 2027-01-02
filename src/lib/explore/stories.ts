import { STORIES, searchStories, type Story } from "@/lib/stories";
import Fuse from "fuse.js";

const MONTHS = ["Jan", "Feb", "Mar", "Apr", "May", "Jun", "Jul", "Aug", "Sep", "Oct", "Nov", "Dec"];

/** Only stories that name a month can sit on a timeline. A bare year is not a date. */
export function storyDate(story: Story): Date | undefined {
  const [, month, year] = /^([A-Z][a-z]{2}) (\d{4})$/.exec(story.when) ?? [];
  const index = MONTHS.indexOf(month);
  return index < 0 ? undefined : new Date(Number(year), index, 15);
}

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

/** Stories that stand together on the timeline: one month, or a year for those that name no month. */
export interface Stop { year: string; /** "Sep", or nothing when only the year is known. */ month?: string; stories: Story[] }

/** Oldest first. Within a year, the ones that only name the year come first. */
export function timelineOf(stories: Story[]): Stop[] {
  const stops = new Map<string, Stop>();
  for (const story of [...stories].sort((a, b) => order(a) - order(b))) {
    const stop = stops.get(story.when) ?? { year: story.when.slice(-4), month: story.when.length > 4 ? story.when.slice(0, 3) : undefined, stories: [] };
    stops.set(story.when, { ...stop, stories: [...stop.stories, story] });
  }
  return Array.from(stops.values());
}
const order = ({ when }: Story) => Number(when.slice(-4)) * 13 + (when.length > 4 ? MONTHS.indexOf(when.slice(0, 3)) + 1 : 0);
