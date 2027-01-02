import type { CSSProperties } from "react";
import { Link } from "next-view-transitions";
import { CommunityIcon } from "@/components/community/communities";
import { TOPIC_COLOR } from "@/lib/topic-color";
import { storyBoard, type Story } from "@/lib/stories";

export function StoryMeta({ story }: { story: Story }) {
  return (
    <span className="story-meta">
      <i style={{ background: TOPIC_COLOR[story.cat] }} aria-hidden="true" />
      <b>{story.cat}</b> {story.place}, {story.when}
    </span>
  );
}

export function StoryNumber({ story }: { story: Pick<Story, "num" | "unit"> }) {
  return (
    <span className="story-number">
      <b>{story.num}</b>
      <span>{story.unit}</span>
    </span>
  );
}

/** A story on the project's own page, which already says whose it is. */
export function StoryRow({ story }: { story: Story }) {
  return (
    <article className="story-row">
      <h2 className="story-title">
        <Link href={`/stories/${story.id}`} className="story-open">{story.head}</Link>
      </h2>
      <StoryTile story={story} />
      <p>{story.dek}</p>
    </article>
  );
}

/** The number is the picture, on its topic's colour. */
export const StoryTile = ({ story }: { story: Story }) => (
  <div className="story-big" style={{ "--tone": TOPIC_COLOR[story.cat] } as CSSProperties}>
    <span className="story-topic">
      <CommunityIcon name={storyBoard(story)} /> {story.cat}
    </span>
    <StoryNumber story={story} />
  </div>
);
