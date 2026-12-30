import Image from "next/image";
import { SIGHTINGS, satUrl, sightingDate } from "@/lib/sightings";
import type { Story } from "@/lib/stories";
import { cn } from "@/lib/utils";

/** The satellite photo of a story's place. Its box decides the shape. */
export function StoryPhoto({ story, className, sizes, priority }: { story: Story; className?: string; sizes: string; priority?: boolean }) {
  return (
    <span className={cn("story-photo", className)}>
      <Image src={satUrl(story.id)} alt="" fill sizes={sizes} priority={priority} />
    </span>
  );
}

/** Says what the photo shows, when it was taken and who took it. */
export function PhotoCredit({ story, className }: { story: Story; className?: string }) {
  const sighting = SIGHTINGS[story.id];
  return (
    <span className={cn("photo-credit", className)}>
      {sighting.what}, {sightingDate(sighting)}. Contains modified Copernicus Sentinel data.
    </span>
  );
}
