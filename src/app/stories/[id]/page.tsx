import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { ExternalLink, MessageSquare } from "lucide-react";
import { StorySticker } from "@/components/explore/story-sticker";
import { StoryArt } from "@/components/stories/story-art";
import { StoryMeta } from "@/components/stories/story-row";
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
  return story ? { title: story.head, description: story.dek } : {};
}

export default function StoryPage({ params }: Props) {
  const story = findStory(params.id);
  if (!story) notFound();

  return (
    <article className="w-full max-w-3xl mx-auto mb-8 space-y-4">
      <Link href="/stories" className="text-xs font-bold text-sky-600 dark:text-sky-400 hover:underline">
        ← All stories
      </Link>
      <StoryArt art={story.art} className="aspect-[16/7] w-full" />
      <StoryMeta story={story} />
      <h1 className="text-2xl sm:text-3xl font-black leading-tight">{story.head}</h1>
      <p className="text-lg text-muted-foreground">{story.dek}</p>
      <div className="retro-box p-4 flex items-baseline gap-3 flex-wrap">
        <b className="text-3xl text-[#2689BF] dark:text-[#52aae0]">{story.num}</b>
        <span className="text-sm text-muted-foreground">{story.unit}</span>
      </div>
      {story.body.map((p) => (
        <p key={p} className="leading-relaxed">{p}</p>
      ))}
      <p className="text-xs text-muted-foreground">
        By {story.by} · {story.stage} · Source: {story.src}
      </p>
      <div className="flex flex-wrap gap-2">
        <Link
          href={`/forum/${storyBoard(story)}`}
          className="retro-btn retro-btn-blue px-4 min-h-11 text-sm font-bold inline-flex items-center gap-2"
        >
          <MessageSquare className="h-4 w-4" /> Discuss in the forum
        </Link>
        {story.url && (
          <a
            href={story.url}
            target="_blank"
            rel="noopener noreferrer"
            className="retro-btn retro-btn-gray px-4 min-h-11 text-sm font-bold inline-flex items-center gap-2"
          >
            Read the source <ExternalLink className="h-3.5 w-3.5" />
          </a>
        )}
        <StorySticker storyId={story.id} />
      </div>
    </article>
  );
}
