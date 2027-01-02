"use client";

import { Check, Plus } from "lucide-react";
import { StoryPicture } from "@/components/stories/story-picture";
import { useTopics } from "@/hooks/use-stories";
import { STORIES, STORY_TOPICS, findStory, storyBoard } from "@/lib/stories";

/** A photo that says at once which topic it is. */
const FACE: Record<string, string> = { energy: "emaps", oceans: "coral", forests: "imazon", air: "breathe", wildlife: "lynx" };

/** What to follow: a photo for each topic. One tap picks it, another lets it go. */
export function TopicPicker() {
  const { topics, toggle } = useTopics();
  return (
    <div className="topic-picker" role="group" aria-label="Topics to follow">
      {STORY_TOPICS.filter((t) => t !== "All").map((name) => {
        const board = name.toLowerCase();
        const on = topics.includes(board);
        const Icon = on ? Check : Plus;
        return (
          <button key={board} type="button" aria-label={name} aria-pressed={on} onClick={() => void toggle(board)}>
            <StoryPicture story={findStory(FACE[board]) ?? STORIES.find((s) => storyBoard(s) === board)!} sizes="240px" />
            <span><b>{name}</b> <Icon aria-hidden="true" /></span>
          </button>
        );
      })}
    </div>
  );
}
