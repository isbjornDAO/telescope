import type { CSSProperties } from "react";
import Image from "next/image";
import { SIGHTINGS, satUrl, sightingDate } from "@/lib/sightings";
import type { Story } from "@/lib/stories";
import { cn } from "@/lib/utils";

/**
 * The satellite photo of a story's place. Its box decides the shape.
 * With `grow`, it swells into the story page and shrinks back again. Use it once per story on a page.
 */
export function StoryPhoto({ story, className, sizes, priority, grow }: { story: Story; className?: string; sizes: string; priority?: boolean; grow?: boolean }) {
  return (
    <span className={cn("story-photo", className)} style={grow ? ({ viewTransitionName: `story-${story.id}` } as CSSProperties) : undefined}>
      <Image src={satUrl(story.id)} alt="" fill sizes={sizes} priority={priority} />
    </span>
  );
}

/** Says what the photo shows, when it was taken and who took it. */
export function PhotoCredit({ story, className, date }: { story: Pick<Story, "id">; className?: string; date?: string }) {
  const sighting = { ...SIGHTINGS[story.id], ...(date && { date }) };
  return (
    <span className={cn("photo-credit", className)}>
      {sighting.what}, {sightingDate(sighting)}. Contains modified Copernicus Sentinel data.
    </span>
  );
}
