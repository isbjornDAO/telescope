"use client";

import { useMemo, useState } from "react";
import { FeedTabs } from "@/components/feed-tabs";
import { PageHead } from "@/components/page-head";
import { Stream } from "@/components/community/stream";
import { PickProjects } from "@/components/stories/by-project";
import { StoryLead, StoryRow } from "@/components/stories/story-row";
import { TourButton } from "@/components/explore/tour-button";
import { StoryViewPanel, ViewSwitcher } from "@/components/explore/view-switcher";
import { buttonVariants } from "@/components/ui/button";
import { useTalkPerTeam } from "@/hooks/use-forum";
import { findStories } from "@/lib/explore/stories";
import type { StoryView } from "@/lib/explore/views";
import { useFollowing } from "@/lib/follow";
import { STORY_TOPICS, storyBoard } from "@/lib/stories";
import { trendingStories, type Trending } from "@/lib/trending";

export type StoryFeed = "latest" | "trending" | "following";

/** Everything the projects have done, all of it checked: stories on the left, their own news beside them. */
export function StoriesBrowser({ initialQuery, initialView, initialFeed }: { initialQuery: string; initialView: StoryView; initialFeed: StoryFeed }) {
  const [query, setQuery] = useState(initialQuery);
  const [topic, setTopic] = useState<string>("All");
  const [view, setView] = useState<StoryView>(initialView);
  const [feed, setFeed] = useState<StoryFeed>(initialFeed);
  const { following } = useFollowing();
  const talk = useTalkPerTeam();
  const { stories, guessed } = useMemo(() => findStories(query, topic), [query, topic]);
  const shown: (Partial<Trending> & Pick<Trending, "story">)[] =
    feed === "trending" ? trendingStories(stories, talk) : stories.filter((s) => feed === "latest" || following.includes(s.id)).map((story) => ({ story }));
  const [lead, ...rest] = shown;
  const board = topic === "All" || !stories[0] ? undefined : storyBoard(stories[0]);

  // Keeps what you look at in the address, so a link to the globe opens the globe.
  const remember = (name: "view" | "feed", value: string, usual: string) => {
    const url = new URL(window.location.href);
    if (value === usual) url.searchParams.delete(name);
    else url.searchParams.set(name, value);
    window.history.replaceState(null, "", url);
  };

  return (
    <div className="stories">
      <PageHead title="Stories" line="Climate news from the projects themselves. Every number has its source.">
        <TourButton />
      </PageHead>
      <div className="stories-tools">
        <FeedTabs
          label="Which stories"
          tabs={[
            { id: "latest", label: "Latest" },
            { id: "trending", label: "Trending" },
            { id: "following", label: "Following", count: following.length },
          ]}
          value={feed}
          onChange={(next) => {
            setFeed(next);
            remember("feed", next, "latest");
          }}
        />
        <ViewSwitcher
          view={view}
          onChange={(next) => {
            setView(next);
            remember("view", next, "list");
          }}
        />
        <div className="stories-topics" role="group" aria-label="Topic" data-tour="topics">
          {STORY_TOPICS.map((t) => (
            <button key={t} type="button" aria-pressed={topic === t} onClick={() => setTopic(t)} className={buttonVariants({ variant: "plain" })}>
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
        {feed === "following" && !following.length ? (
          <PickProjects />
        ) : view !== "list" ? (
          <div className="stories-panel">
            <StoryViewPanel view={view} stories={shown.map((s) => s.story)} />
          </div>
        ) : (
          <div className="stories-both">
            <div className="stories-lead">{lead ? <StoryLead {...lead} /> : <p className="home-empty">No stories match. Try another word or topic.</p>}</div>
            <section className="stories-news" aria-labelledby="project-news">
              <h2 id="project-news">{feed === "trending" ? "News people talk about" : feed === "following" ? "News from projects you follow" : "Latest news from the projects"}</h2>
              <Stream key={`${feed}${topic}`} place="news" board={board} teams={feed === "following" ? following : undefined} busy={feed === "trending"} short />
            </section>
            <div className="stories-list">
              {rest.map((s) => (
                <StoryRow key={s.story.id} {...s} />
              ))}
              {feed === "following" && <PickProjects />}
            </div>
          </div>
        )}
      </div>
    </div>
  );
}
