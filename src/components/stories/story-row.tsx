import Link from "next/link";
import { Tilt } from "@/components/explore/tilt";
import { StoryArt } from "@/components/stories/story-art";
import type { Story } from "@/lib/stories";

export function StoryMeta({ story }: { story: Story }) {
  return (
    <span className="block text-[11px] text-muted-foreground">
      <b className="text-[#2689BF] dark:text-[#52aae0]">{story.cat}</b> · {story.place} · {story.when}
    </span>
  );
}

export function StoryRow({ story }: { story: Story }) {
  return (
    <Link
      href={`/stories/${story.id}`}
      className="group flex items-center gap-3 px-3.5 sm:px-4 py-3 hover:bg-sky-50/60 dark:hover:bg-zinc-800/50 transition-colors"
    >
      <StoryArt art={story.art} className="h-14 w-20 sm:h-16 sm:w-24 shrink-0" />
      <span className="min-w-0 flex-1 space-y-0.5">
        <StoryMeta story={story} />
        <span className="block text-sm font-semibold leading-snug text-zinc-900 dark:text-zinc-100 group-hover:text-sky-600 dark:group-hover:text-sky-400">
          {story.head}
        </span>
      </span>
      <span className="hidden sm:block w-28 shrink-0 text-right">
        <b className="block text-base text-[#2689BF] dark:text-[#52aae0] tabular-nums">{story.num}</b>
        <span className="block text-[11px] leading-tight text-muted-foreground">{story.unit}</span>
      </span>
    </Link>
  );
}

export function StoryLead({ story }: { story: Story }) {
  return (
    <Link
      href={`/stories/${story.id}`}
      className="group grid sm:grid-cols-2 gap-4 p-3.5 sm:p-4 hover:bg-sky-50/60 dark:hover:bg-zinc-800/50 transition-colors"
    >
      <Tilt>
        <StoryArt art={story.art} className="aspect-[16/10] w-full" />
      </Tilt>
      <span className="flex flex-col justify-center gap-2">
        <StoryMeta story={story} />
        <span className="block text-xl font-black leading-tight text-zinc-900 dark:text-zinc-100 group-hover:text-sky-600 dark:group-hover:text-sky-400">
          {story.head}
        </span>
        <span className="block text-sm text-muted-foreground">{story.dek}</span>
        <span className="flex items-baseline gap-2">
          <b className="text-2xl text-[#2689BF] dark:text-[#52aae0] tabular-nums">{story.num}</b>
          <span className="text-xs text-muted-foreground">{story.unit}</span>
        </span>
      </span>
    </Link>
  );
}
