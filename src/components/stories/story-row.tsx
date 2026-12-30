import { Link } from "next-view-transitions";
import { Tilt } from "@/components/explore/tilt";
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

export function StoryRow({ story }: { story: Story }) {
  return (
    <Link href={`/stories/${story.id}`} className="story-row">
      <StoryPhoto story={story} sizes="(min-width: 640px) 220px, 112px" grow />
      <span className="min-w-0">
        <StoryMeta story={story} />
        <span className="story-title">{story.head}</span>
      </span>
      <StoryNumber story={story} />
    </Link>
  );
}

export function StoryLead({ story }: { story: Story }) {
  return (
    <Link href={`/stories/${story.id}`} className="story-lead">
      <Tilt>
        <StoryPhoto story={story} sizes="(min-width: 1024px) 640px, 100vw" priority grow />
      </Tilt>
      <span className="story-lead-text">
        <StoryMeta story={story} />
        <span className="story-title">{story.head}</span>
        <span className="text-muted-foreground">{story.dek}</span>
        <StoryNumber story={story} />
      </span>
    </Link>
  );
}
