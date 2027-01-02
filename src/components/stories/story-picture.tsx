"use client";

import { useCallback, useState } from "react";
import Image from "next/image";
import { SIGHTINGS, satUrl, sightingDate } from "@/lib/sightings";
import { photoOf } from "@/lib/story-photos";
import type { Story } from "@/lib/stories";
import { cn } from "@/lib/utils";

/** The photo of a story. When there is none, or it does not load, the place from above stands in. Its box decides the shape. */
export function StoryPicture({ story, sizes, priority, className }: { story: Story; sizes: string; priority?: boolean; className?: string }) {
  const [failed, setFailed] = useState(false);
  // A picture can fail before the page is awake to hear about it.
  const gone = useCallback((img: HTMLImageElement | null) => void (img?.complete && !img.naturalWidth && setFailed(true)), []);
  const photo = failed ? undefined : photoOf(story.id);
  return (
    <span className={cn("story-photo", className)}>
      {photo ? (
        <Image src={photo.src} alt={photo.what} fill sizes={sizes} priority={priority} style={{ objectPosition: photo.focus }} ref={gone} onError={() => setFailed(true)} />
      ) : (
        <Image src={satUrl(story.id)} alt={`${SIGHTINGS[story.id].what}, from above`} fill sizes={sizes} priority={priority} />
      )}
    </span>
  );
}

/** What is in the photo, who took it and under which licence, each with its page. */
export function PictureCredit({ id }: { id: string }) {
  const photo = photoOf(id);
  const sighting = SIGHTINGS[id];
  if (!photo) return <>{sighting.what}, {sightingDate(sighting)}. Contains modified Copernicus Sentinel data.</>;
  return (
    <>
      {photo.what}
      {photo.taken && !photo.what.includes(photo.taken) && `, ${photo.taken}`}. Photo:{" "}
      <a href={photo.page} target="_blank" rel="noopener noreferrer">{photo.by}</a>,{" "}
      {photo.licenceUrl ? <a href={photo.licenceUrl} target="_blank" rel="noopener noreferrer">{photo.licence}</a> : photo.licence}, cropped.
    </>
  );
}

/** The credit, folded into a small mark on the photo. */
export const PictureBy = ({ id }: { id: string }) => (
  <details className="picture-by">
    <summary aria-label="Who took this photo">©</summary>
    <small><PictureCredit id={id} /></small>
  </details>
);

/** Every credit on the page in one list, for views where the photos are too small to carry their own. */
export const PictureCredits = ({ stories }: { stories: Story[] }) => (
  <details className="picture-credits">
    <summary>Photo credits</summary>
    <ul>
      {stories.map(({ id }) => (
        <li key={id}><PictureCredit id={id} /></li>
      ))}
    </ul>
  </details>
);
