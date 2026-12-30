"use client";

import { useMemo, useState } from "react";
import { PageHead } from "@/components/page-head";
import { StoryLead, StoryRow } from "@/components/stories/story-row";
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
    <div className="stories">
      <PageHead title="Stories" line="Climate solutions that are working. Every number has its source.">
        <TourButton />
      </PageHead>
      <div className="stories-tools">
        <ViewSwitcher view={view} onChange={changeView} />
        <div className="stories-topics" role="group" aria-label="Topic" data-tour="topics">
          {STORY_TOPICS.map((t) => (
            <button key={t} type="button" aria-pressed={topic === t} onClick={() => setTopic(t)} className={`retro-btn ${topic === t ? "retro-btn-blue" : "retro-btn-gray"}`}>
              {t}
            </button>
          ))}
        </div>
        <input type="search" value={query} onChange={(e) => setQuery(e.target.value)} placeholder="Search stories" aria-label="Search stories" data-tour="search" className="field" />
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
