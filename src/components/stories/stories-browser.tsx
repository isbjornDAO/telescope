"use client";

import { useMemo, useState } from "react";
import { StoryLead, StoryRow } from "@/components/stories/story-row";
import { SoundToggle } from "@/components/explore/sound";
import { TourButton } from "@/components/explore/tour-button";
import { StoryViewPanel, ViewSwitcher } from "@/components/explore/view-switcher";
import { findStories } from "@/lib/explore/stories";
import type { StoryView } from "@/lib/explore/views";
import { STORY_TOPICS } from "@/lib/stories";

export function StoriesBrowser({ initialQuery, initialView }: { initialQuery: string; initialView: StoryView }) {
  const [query, setQuery] = useState(initialQuery);
  const [topic, setTopic] = useState<string>("All");
  const [view, setView] = useState<StoryView>(initialView);
  const { stories, guessed } = useMemo(() => findStories(query, topic), [query, topic]);
  const [lead, ...rest] = stories;

  const changeView = (next: StoryView) => {
    setView(next);
    // Keeps the view in the address, so a link to the globe opens the globe.
    const url = new URL(window.location.href);
    if (next === "list") url.searchParams.delete("view");
    else url.searchParams.set("view", next);
    window.history.replaceState(null, "", url);
  };

  return (
    <div className="w-full mb-4 space-y-4">
      <h1 className="page-title">Stories</h1>
      <div className="flex flex-wrap items-center justify-between gap-3">
        <ViewSwitcher view={view} onChange={changeView} />
        <div className="flex flex-wrap gap-1.5">
          <TourButton />
          <SoundToggle />
        </div>
      </div>
      <div className="flex flex-col sm:flex-row sm:items-center gap-3">
        <div className="min-w-0 -mb-1 pb-1 flex-1 flex gap-1.5 overflow-x-auto sm:flex-wrap sm:overflow-visible [scrollbar-width:none] [&>*]:shrink-0" role="group" aria-label="Topic" data-tour="topics">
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
          data-tour="search"
          className="h-10 w-full sm:w-56 px-3 text-base sm:text-sm field"
        />
      </div>
      {guessed && (
        <p className="text-sm text-muted-foreground" role="status">
          No exact match. These are the closest.
        </p>
      )}

      <div data-tour="stories">
        <div className="stories-panel">
          {!lead ? (
            <p className="px-4 py-10 text-center text-sm text-muted-foreground">
              No stories match. Try another word or topic.
            </p>
          ) : view === "list" ? (
            <div className="stories-list">
              <StoryLead story={lead} />
              {rest.map((s) => (
                <StoryRow key={s.id} story={s} />
              ))}
            </div>
          ) : (
            <StoryViewPanel view={view} stories={stories} />
          )}
        </div>
      </div>
    </div>
  );
}
