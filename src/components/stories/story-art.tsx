import { STORY_ART } from "@/components/stories/story-art-data";
import { cn } from "@/lib/utils";

/** The drawings are fixed strings in this repository, never user input. */
export function StoryArt({ art, className }: { art: string; className?: string }) {
  return (
    <span
      className={cn(
        "block overflow-hidden rounded border border-zinc-300 dark:border-zinc-700 bg-[#eef6fb]",
        className
      )}
    >
      <svg
        viewBox="0 0 400 250"
        preserveAspectRatio="xMidYMid slice"
        className="block h-full w-full"
        aria-hidden="true"
        dangerouslySetInnerHTML={{ __html: STORY_ART[art] ?? STORY_ART.ice }}
      />
    </span>
  );
}
