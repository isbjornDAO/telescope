import data from "./stories.json";

/** Magazine stories. Every number carries its source and date. */
export interface Story {
  id: string;
  art: string;
  cat: string;
  head: string;
  dek: string;
  num: string;
  unit: string;
  place: string;
  stage: string;
  by: string;
  when: string;
  src: string;
  url?: string;
  site?: string;
  body: string[];
}

export const STORIES = data as Story[];

export const STORY_TOPICS = ["All", "Energy", "Oceans", "Forests", "Air", "Wildlife"] as const;

/** Which forum board a story's conversation belongs on. */
const BOARD_BY_TOPIC: Record<string, string> = {
  Energy: "energy",
  Oceans: "oceans",
  Forests: "forests",
  Air: "air",
  Wildlife: "wildlife",
  "From the ice": "wildlife",
};

export function storyBoard(story: Story): string {
  return BOARD_BY_TOPIC[story.cat] ?? "gen";
}

const MONTHS = "JanFebMarAprMayJunJulAugSepOctNovDec";
/** "May 2026" is later than "2026", which is later than "Dec 2025". */
const monthsIn = ({ when }: Story) => Number(when.slice(-4)) * 12 + (when.length > 4 ? MONTHS.indexOf(when.slice(0, 3)) / 3 : -0.5);
/** For sorting. Stories from the same month keep the order they are written in. */
export const newestFirst = (a: Story, b: Story) => monthsIn(b) - monthsIn(a);
/** The month it is from, as "2026-05". A story with only a year counts from January. */
export const storyMonth = ({ when }: Story) => `${when.slice(-4)}-${String(when.length > 4 ? MONTHS.indexOf(when.slice(0, 3)) / 3 + 1 : 1).padStart(2, "0")}`;

export function findStory(id: string): Story | undefined {
  return STORIES.find((s) => s.id === id);
}

/** Every word must appear somewhere in the story. */
export function searchStories(query: string, topic = "All"): Story[] {
  const words = query.toLowerCase().split(/\s+/).filter(Boolean);
  return STORIES.filter((s) => {
    if (topic !== "All" && s.cat !== topic) return false;
    const text = [s.head, s.dek, s.by, s.place, s.cat, s.num, s.unit, ...s.body]
      .join(" ")
      .toLowerCase();
    return words.every((w) => text.includes(w));
  });
}
