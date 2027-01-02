import type { CSSProperties } from "react";
import { Link } from "next-view-transitions";
import { CommunityIcon } from "@/components/community/communities";
import { ByProject, ByTeam, type OpenProject } from "@/components/stories/by-project";
import { StoryPhoto } from "@/components/stories/story-photo";
import { SIGHTINGS, sightingDate } from "@/lib/sightings";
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
      <b>{story.num}</b>{" "}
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
  /** The first of a list: its photo leads the page. */
  lead?: boolean;
  /** This project is open beside the list. */
  open?: boolean;
  onOpen?: OpenProject;
}

/** The photo of its place, who, what they did and the number. The headline's link covers the whole row, and the project's own links sit above it. */
export function StoryRow({ story, why, plain, lead, open, onOpen }: Props) {
  const title = (
    <h2 className="story-title">
      <Link href={`/stories/${story.id}`} className="story-open">{story.head}</Link>
    </h2>
  );
  if (plain)
    return (
      <article className="story-row plain">
        {title}
        <StoryTile story={story} />
        <p>{story.dek}</p>
      </article>
    );
  return (
    <article className={lead ? "story-row lead" : "story-row"} data-open={open ? "" : undefined}>
      <StoryPhoto story={story} sizes={lead ? "(min-width: 1080px) 808px, 100vw" : "200px"} small={!lead} priority={lead} grow />
      {lead && <span className="story-seen">{SIGHTINGS[story.id].what}, {sightingDate(SIGHTINGS[story.id])}</span>}
      <ByProject story={story} note={why ?? story.when} onOpen={onOpen} />
      {title}
      <p className="story-fact">
        <CommunityIcon name={storyBoard(story)} />
        <span className="sr-only">{story.cat}: </span>
        <StoryNumber story={story} />
      </p>
      <ByTeam story={story} onOpen={onOpen} />
    </article>
  );
}

/** The number on its topic's colour, where no photo stands beside it. */
export const StoryTile = ({ story }: { story: Story }) => (
  <div className="story-big" style={{ "--tone": TOPIC_COLOR[story.cat] } as CSSProperties}>
    <span className="story-topic">
      <CommunityIcon name={storyBoard(story)} /> {story.cat}
    </span>
    <StoryNumber story={story} />
  </div>
);
