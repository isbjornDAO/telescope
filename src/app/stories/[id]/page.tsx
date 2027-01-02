import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { buttonVariants } from "@/components/ui/button";
import { Talk } from "@/components/community/stream-item";
import { StorySticker } from "@/components/explore/story-sticker";
import { ByProject } from "@/components/stories/by-project";
import { ProjectCard } from "@/components/stories/project-card";
import { StoryLens } from "@/components/stories/story-lens";
import { StoryCard } from "@/components/stories/story-card";
import { PictureCredit, StoryPicture } from "@/components/stories/story-picture";
import { StoryMeta, StoryTile } from "@/components/stories/story-row";
import { teamOf } from "@/lib/organisations";
import { satUrl } from "@/lib/sightings";
import { STORIES, findStory, newestFirst } from "@/lib/stories";

interface Props {
  params: { id: string };
}

export const dynamicParams = false;

export function generateStaticParams() {
  return STORIES.map(({ id }) => ({ id }));
}

export function generateMetadata({ params }: Props): Metadata {
  const story = findStory(params.id);
  return story ? { title: story.head, description: story.dek, openGraph: { images: satUrl(story.id) } } : {};
}

export default function StoryPage({ params }: Props) {
  const story = findStory(params.id);
  if (!story) notFound();

  const more = STORIES.filter((s) => s.id !== story.id)
    .sort((a, b) => Number(b.cat === story.cat) - Number(a.cat === story.cat) || newestFirst(a, b))
    .slice(0, 3);

  return (
    <article className="story">
      <StoryLens story={story} />
      <div className="story-both">
        <div>
          <header className="story-head">
            <ByProject story={story} note={teamOf(story.id).does} big />
            <h1>{story.head}</h1>
            <StoryMeta story={story} />
          </header>
          <figure className="story-figure">
            <StoryPicture story={story} sizes="(max-width: 1079px) 100vw, 760px" />
            <figcaption className="photo-credit"><PictureCredit id={story.id} /></figcaption>
          </figure>
          <StoryTile story={story} />
          <div className="story-body">
            {story.body.map((p) => (
              <p key={p}>{p}</p>
            ))}
          </div>
          <p className="fine">
            Source: {story.src}. Status: {story.stage.toLowerCase()}. Written by Telescope.
          </p>
          <div className="story-actions">
            {story.url && (
              <a href={story.url} target="_blank" rel="noopener noreferrer" className={buttonVariants({ variant: "plain" })}>
                Read the source
              </a>
            )}
            <StorySticker storyId={story.id} />
          </div>
        </div>
        <aside>
          <ProjectCard story={story} plain />
        </aside>
        <Talk about={`story:${story.id}`} />
      </div>
      <section className="story-more" aria-labelledby="more">
        <h2 id="more">More stories</h2>
        <div className="story-cards">
          {more.map((s) => (
            <StoryCard key={s.id} story={s} />
          ))}
        </div>
      </section>
    </article>
  );
}
