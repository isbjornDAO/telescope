export const STORY_VIEWS = ["list", "globe", "web", "timeline", "magazine", "desktop"] as const;
export type StoryView = (typeof STORY_VIEWS)[number];

export function toStoryView(value: unknown): StoryView {
  return STORY_VIEWS.find((v) => v === value) ?? "list";
}

/** The other ways to look, in the order they are offered. */
export const VIEW_NAMES: { id: Exclude<StoryView, "list">; label: string }[] = [
  { id: "globe", label: "Globe" },
  { id: "web", label: "Web" },
  { id: "timeline", label: "Timeline" },
  { id: "magazine", label: "Magazine" },
  { id: "desktop", label: "Desktop" },
];
