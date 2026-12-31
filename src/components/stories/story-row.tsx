import { Link } from "next-view-transitions";
import { Tilt } from "@/components/explore/tilt";
import { ByProject } from "@/components/stories/by-project";
import { StoryPhoto } from "@/components/stories/story-photo";
import { TOPIC_COLOR } from "@/lib/topic-color";
import type { Story } from "@/lib/stories";

export function StoryMeta({ story }: { story: Story }) {
  return (
    <span className="story-meta">
      <i style={{ background: TOPIC_COLOR[story.cat] }} aria-hidden="true" />
      <b>{story.cat}</b> {story.place}, {story.when}
    </span>
  );
}

export function StoryNumber({ story }: { story: Story }) {
  return (
    <span className={story.num.length > 6 ? "story-number long" : "story-number"}>
      <b>{story.num}</b>
      <span>{story.unit}</span>
    </span>
  );
}

interface Props { story: Story; /** Why it is trending. */ why?: string }

/** The headline's link covers the whole row. The project's name and Follow sit above it. */
export function StoryRow({ story, why }: Props) {
  return (
    <article className="story-row">
      <StoryPhoto story={story} sizes="(min-width: 640px) 220px, 112px" grow />
      <div className="min-w-0">
        <ByProject story={story} />
        <h2 className="story-title">
          <Link href={`/stories/${story.id}`} className="story-open">{story.head}</Link>
        </h2>
        {why ? <span className="story-why">{why}</span> : <StoryMeta story={story} />}
      </div>
      <StoryNumber story={story} />
    </article>
  );
}

export function StoryLead({ story, why }: Props) {
  return (
    <article className="story-lead">
      <Tilt>
        <StoryPhoto story={story} sizes="(min-width: 1024px) 640px, 100vw" priority grow />
      </Tilt>
      <div className="story-lead-text">
        <ByProject story={story} size={38} />
        <h2 className="story-title">
          <Link href={`/stories/${story.id}`} className="story-open">{story.head}</Link>
        </h2>
        <span className="text-muted-foreground">{story.dek}</span>
        {why && <span className="story-why">{why}</span>}
        <StoryNumber story={story} />
      </div>
    </article>
  );
}
