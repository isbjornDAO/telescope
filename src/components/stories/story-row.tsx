import type { CSSProperties } from "react";
import { Link } from "next-view-transitions";
import { CommunityIcon } from "@/components/community/communities";
import { ByProject, ByTeam, type OpenProject } from "@/components/stories/by-project";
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
    <span className={story.num.length > 6 ? "story-number long" : "story-number"}>
      <b>{story.num}</b>
      <span>{story.unit}</span>
    </span>
  );
}

interface Props {
  story: Story;
  /** Why it is trending. */
  why?: string;
  /** On the project's own page, which already says whose it is. */
  plain?: boolean;
  /** This project is open beside the list. */
  open?: boolean;
  onOpen?: OpenProject;
}

/** Who, what they did, the number, and the people. The headline's link covers the whole row, and the project's own links sit above it. */
export function StoryRow({ story, why, plain, open, onOpen }: Props) {
  return (
    <article className={plain ? "story-row plain" : "story-row"} data-open={open ? "" : undefined}>
      {!plain && <ByProject story={story} note={why ?? story.when} onOpen={onOpen} />}
      <h2 className="story-title">
        <Link href={`/stories/${story.id}`} className="story-open">{story.head}</Link>
      </h2>
      <StoryTile story={story} />
      {plain ? <p>{story.dek}</p> : <ByTeam story={story} onOpen={onOpen} />}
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
