"use client";

import { useState } from "react";
import { Earth } from "@/components/earth/earth";
import { StorySighting } from "@/components/earth/story-sighting";
import type { Story } from "@/lib/stories";

export default function GlobeView({ stories }: { stories: Story[] }) {
  const [picked, setPicked] = useState<Story | null>(null);
  // A search can take the open story away.
  const story = picked && stories.includes(picked) ? picked : null;
  return (
    <div className="explore-night globe-view">
      <Earth stories={stories} picked={story} onPick={setPicked} />
      {story ? (
        <StorySighting story={story} stories={stories} onPick={setPicked} />
      ) : (
        <p className="globe-hint">Turn the Earth. Each light is a story.</p>
      )}
    </div>
  );
}
