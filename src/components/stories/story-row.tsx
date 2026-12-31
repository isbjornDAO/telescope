import { Link } from "next-view-transitions";
import { ByProject } from "@/components/stories/by-project";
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

export function StoryNumber({ story }: { story: Pick<Story, "num" | "unit"> }) {
  return (
    <span className={story.num.length > 6 ? "story-number long" : "story-number"}>
      <b>{story.num}</b>
      <span>{story.unit}</span>
    </span>
  );
}

interface Props { story: Story; /** Why it is trending. */ why?: string; /** On the project's own page, which already says whose it is. */ plain?: boolean }

/** The headline's link covers the whole row. The project's name and Follow sit above it. */
export function StoryRow({ story, why, plain }: Props) {
  return (
    <article className="story-row">
      <Big story={story} />
      <div className="min-w-0">
        {!plain && <ByProject story={story} />}
        <h2 className="story-title">
          <Link href={`/stories/${story.id}`} className="story-open">{story.head}</Link>
        </h2>
        {plain ? <p>{story.dek}</p> : why ? <span className="story-why">{why}</span> : <StoryMeta story={story} />}
      </div>
    </article>
  );
}

export function StoryLead({ story, why }: Props) {
  return (
    <article className="story-row story-lead">
      <Big story={story} />
      <div className="min-w-0">
        <ByProject story={story} big />
        <h2 className="story-title">
          <Link href={`/stories/${story.id}`} className="story-open">{story.head}</Link>
        </h2>
        <p>{story.dek}</p>
        {why ? <span className="story-why">{why}</span> : <StoryMeta story={story} />}
      </div>
    </article>
  );
}

/** The number is the picture, on its topic's colour. */
const Big = ({ story }: { story: Story }) => (
  <div className="story-big" style={{ background: TOPIC_COLOR[story.cat] }}>
    <StoryNumber story={story} />
  </div>
);
