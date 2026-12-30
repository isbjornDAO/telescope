import type { Metadata } from "next";
import { Link } from "next-view-transitions";
import { notFound } from "next/navigation";
import { FollowButton } from "@/components/community/follow-button";
import { StorySticker } from "@/components/explore/story-sticker";
import { ReadAloud } from "@/components/stories/read-aloud";
import { StoryLens } from "@/components/stories/story-lens";
import { StoryPhoto } from "@/components/stories/story-photo";
import { StoryMeta, StoryNumber } from "@/components/stories/story-row";
import { satUrl } from "@/lib/sightings";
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
  return story ? { title: story.head, description: story.dek, openGraph: { images: satUrl(story.id) } } : {};
}

export default function StoryPage({ params }: Props) {
  const story = findStory(params.id);
  if (!story) notFound();

  const more = STORIES.filter((s) => s.id !== story.id)
    .sort((a, b) => Number(b.cat === story.cat) - Number(a.cat === story.cat))
    .slice(0, 3);

  return (
    <article className="story">
      <StoryLens story={story} />
      <header className="story-head">
        <StoryMeta story={story} />
        <h1>{story.head}</h1>
        <p>{story.dek}</p>
        <ReadAloud text={[story.head, story.dek, ...story.body]} />
      </header>
      <div className="story-main">
        <aside>
          <StoryNumber story={story} />
          <p>
            Source: {story.src}. By{" "}
            <Link href={`/organisations/${story.id}`} className="underline underline-offset-4">
              {story.by}
            </Link>
            . Status: {story.stage.toLowerCase()}.
          </p>
          <FollowButton id={story.id} name={story.by} />
        </aside>
        <div className="story-body">
          {story.body.map((p) => (
            <p key={p}>{p}</p>
          ))}
          <div className="story-actions">
            <Link href={`/forum/${storyBoard(story)}`} className="sun-button">
              Talk about it
            </Link>
            {story.url && (
              <a href={story.url} target="_blank" rel="noopener noreferrer" className="retro-btn retro-btn-gray px-4 min-h-11 text-sm">
                Read the source
              </a>
            )}
            <StorySticker storyId={story.id} />
          </div>
        </div>
      </div>
      <section className="story-more">
        <h2>Look somewhere else</h2>
        <div className="home-four story-three">
          {more.map((s) => (
            <Link key={s.id} href={`/stories/${s.id}`}>
              <StoryPhoto story={s} sizes="(min-width: 900px) 330px, 50vw" grow />
              <StoryMeta story={s} />
              <h3>{s.head}</h3>
            </Link>
          ))}
        </div>
      </section>
    </article>
  );
}
