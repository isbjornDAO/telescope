"use client";

import { useState } from "react";
import { Newspaper } from "lucide-react";
import { RetroBox } from "@/components/world/primitives";
import { StoryLead, StoryRow } from "@/components/stories/story-row";
import { STORY_TOPICS, searchStories } from "@/lib/stories";

export function StoriesBrowser({ initialQuery }: { initialQuery: string }) {
  const [query, setQuery] = useState(initialQuery);
  const [topic, setTopic] = useState<string>("All");
  const [lead, ...rest] = searchStories(query, topic);

  return (
    <div className="w-full mb-8 space-y-4">
      <div className="flex flex-col sm:flex-row sm:items-center gap-3">
        <div className="flex flex-wrap gap-1.5 flex-1" role="group" aria-label="Topic">
          {STORY_TOPICS.map((t) => (
            <button
              key={t}
              type="button"
              aria-pressed={topic === t}
              onClick={() => setTopic(t)}
              className={`retro-btn px-3 min-h-10 text-xs font-bold ${topic === t ? "retro-btn-blue" : "retro-btn-gray"}`}
            >
              {t}
            </button>
          ))}
        </div>
        <input
          type="search"
          value={query}
          onChange={(e) => setQuery(e.target.value)}
          placeholder="Search stories"
          aria-label="Search stories"
          className="h-10 w-full sm:w-56 px-3 text-base sm:text-sm rounded bg-white dark:bg-[#1c212a] border border-zinc-300 dark:border-zinc-700 outline-none focus:border-[#4f8aae]"
        />
      </div>

      <RetroBox title="Stories" icon={<Newspaper />} contentClassName="!p-0">
        {lead ? (
          <div className="divide-y divide-zinc-200 dark:divide-zinc-800">
            <StoryLead story={lead} />
            {rest.map((s) => (
              <StoryRow key={s.id} story={s} />
            ))}
          </div>
        ) : (
          <p className="px-4 py-10 text-center text-sm text-muted-foreground">
            No stories match. Try another word or topic.
          </p>
        )}
      </RetroBox>
    </div>
  );
}
