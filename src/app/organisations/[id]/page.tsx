import type { Metadata } from "next";
import { Link } from "next-view-transitions";
import { notFound } from "next/navigation";
import { Landscape } from "@/components/organisation/landscape";
import { StoryPhoto } from "@/components/stories/story-photo";
import { StoryMeta, StoryNumber } from "@/components/stories/story-row";
import { LANDSCAPE_KM, landDay, reliefOf, stretchOf } from "@/lib/places";
import { SIGHTINGS, sightingDate } from "@/lib/sightings";
import { STORIES, findStory, storyBoard } from "@/lib/stories";

interface Props {
  params: { id: string };
}

export const dynamicParams = false;

export function generateStaticParams() {
  return STORIES.map(({ id }) => ({ id }));
}

export function generateMetadata({ params }: Props): Metadata {
  const story = findStory(params.id);
  return story ? { title: story.by, description: `${story.by} on Telescope: ${story.head}` } : {};
}

/** The people behind a story, on their own piece of land. */
export default function OrganisationPage({ params }: Props) {
  const story = findStory(params.id);
  if (!story) notFound();
  const place = SIGHTINGS[story.id].what;
  const relief = reliefOf(story.id);
  const stretch = stretchOf(relief);
  const site = story.site ?? story.url;

  return (
    <article className="org">
      <div className="org-top">
        <Landscape id={story.id} stretch={stretch} label={`${place}, a ${LANDSCAPE_KM} km square of land in 3D`} />
        <header>
          <h1>{story.by}</h1>
          <p>{story.place}</p>
        </header>
      </div>
      <p className="org-note">
        {place}, {LANDSCAPE_KM} km across. Drag to turn it.{" "}
        {relief > 0 && `Real heights, ${relief.toLocaleString("en-GB")} m from lowest to highest${stretch > 1 ? `, drawn ${stretch} times taller` : ""}. `}
        Photo {sightingDate({ ...SIGHTINGS[story.id], date: landDay(story.id) })}. Contains modified Copernicus Sentinel data.
      </p>
      <div className="org-main">
        <StoryNumber story={story} />
        <div>
          <div className="story-actions">
            {site && (
              <a href={site} target="_blank" rel="noopener noreferrer" className="sun-button">
                Visit {story.by}
              </a>
            )}
            <Link href={`/forum/${storyBoard(story)}`} className="retro-btn retro-btn-gray">
              Talk about their work
            </Link>
          </div>
        </div>
      </div>
      <Link href={`/stories/${story.id}`} className="org-story">
        <StoryPhoto story={story} sizes="(min-width: 760px) 520px, 100vw" grow />
        <span>
          <StoryMeta story={story} />
          <span className="story-title">{story.head}</span>
          <span className="text-muted-foreground">{story.dek}</span>
        </span>
      </Link>
    </article>
  );
}
