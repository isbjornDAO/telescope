export const STORY_VIEWS = ["list", "globe", "web", "timeline", "magazine", "desktop"] as const;
export type StoryView = (typeof STORY_VIEWS)[number];

export function toStoryView(value: unknown): StoryView {
  return STORY_VIEWS.find((v) => v === value) ?? "list";
}
