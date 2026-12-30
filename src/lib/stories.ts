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
