"use client";

import { Link } from "next-view-transitions";
import { Button, buttonVariants } from "@/components/ui/button";
import { PhotoCredit } from "@/components/stories/story-photo";
import type { Story } from "@/lib/stories";

/** What you read while the telescope is zoomed in on a story. */
export function StorySighting({ story, stories, onPick }: { story: Story; stories: Story[]; onPick: (story: Story | null) => void }) {
  const next = stories[(stories.indexOf(story) + 1) % stories.length];
  return (
    <div className="sighting" key={story.id} role="status">
      <span className={story.num.length > 6 ? "sighting-number long" : "sighting-number"}>{story.num}</span>
      <span className="sighting-unit">{story.unit}</span>
      <h2>{story.head}</h2>
      <div className="sighting-actions">
        <Link href={`/stories/${story.id}`} className={buttonVariants()}>
          Read the story
        </Link>
        {stories.length > 1 && (
          <Button type="button" variant="sky" onClick={() => onPick(next)}>
            Next place
          </Button>
        )}
        <Button type="button" variant="sky" onClick={() => onPick(null)}>
          Zoom out
        </Button>
      </div>
      <PhotoCredit story={story} />
    </div>
  );
}
