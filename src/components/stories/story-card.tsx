import { Link } from "next-view-transitions";
import { MessageCircle, TrendingUp } from "lucide-react";
import { CommunityIcon } from "@/components/community/communities";
import { ByProject, type OpenProject } from "@/components/stories/by-project";
import { PictureBy, StoryPicture } from "@/components/stories/story-picture";
import { StoryNumber } from "@/components/stories/story-row";
import { storyBoard, type Story } from "@/lib/stories";
import type { Why } from "@/lib/trending";

interface Props {
  story: Story;
  /** Why it is trending. */
  why?: Why;
  /** The first one: twice as wide, with its first lines. */
  lead?: boolean;
  /** This project is open beside the list. */
  open?: boolean;
  onOpen?: OpenProject;
}

/** One story: a real photo with its number on it, the headline, and whose it is in one line. The headline's link covers the whole card. */
export function StoryCard({ story, why, lead, open, onOpen }: Props) {
  const Icon = why?.kind === "talk" ? MessageCircle : TrendingUp;
  return (
    <article className="story-card" data-lead={lead || undefined} data-open={open || undefined}>
      <div className="story-card-photo">
        <StoryPicture story={story} priority={lead} sizes={lead ? "(max-width: 1079px) 100vw, 810px" : "(max-width: 639px) 100vw, (max-width: 1079px) 50vw, 400px"} />
        <span className="story-topic"><CommunityIcon name={storyBoard(story)} /> {story.cat}</span>
        <StoryNumber story={story} />
        <PictureBy id={story.id} />
      </div>
      <div className="story-card-words">
        {why && <p className="story-why"><Icon aria-hidden="true" /> {why.says}</p>}
        <h2 className="story-title">
          <Link href={`/stories/${story.id}`} className="story-open">{story.head}</Link>
        </h2>
        {lead && <p>{story.dek}</p>}
        <ByProject story={story} note={story.when} onOpen={onOpen} />
      </div>
    </article>
  );
}
