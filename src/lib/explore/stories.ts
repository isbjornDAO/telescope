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
