"use client";

import { useEffect, useMemo, useRef, useSyncExternalStore } from "react";
import { useSearchParams } from "next/navigation";
import { X } from "lucide-react";
import { FeedTabs } from "@/components/feed-tabs";
import { CommunityIcon } from "@/components/community/communities";
import { StoryViewPanel, ViewSwitcher } from "@/components/explore/view-switcher";
import { PickProjects } from "@/components/stories/by-project";
import { ProjectCard } from "@/components/stories/project-card";
import { StoriesNews } from "@/components/stories/stories-news";
import { StoryRow } from "@/components/stories/story-row";
import { buttonVariants } from "@/components/ui/button";
import { Drawer, DrawerContent, DrawerTitle } from "@/components/ui/drawer";
import { usePublicTeams, useTalkPerTeam } from "@/hooks/use-forum";
import { findStories } from "@/lib/explore/stories";
import { toStoryView } from "@/lib/explore/views";
import { useFollowing } from "@/lib/follow";
import { STORY_TOPICS, findStory, newestFirst, storyBoard, type Story } from "@/lib/stories";
import { trendingStories, type Trending } from "@/lib/trending";

const FEEDS = ["latest", "trending", "following"] as const;

/** Wide enough for a project to open beside the list. Below that it slides up over it. */
const WIDE = "(min-width: 1080px)";
const onWide = (tell: () => void) => {
  const query = matchMedia(WIDE);
  query.addEventListener("change", tell);
  return () => query.removeEventListener("change", tell);
};

/** Everything the projects have done, all of it checked: stories on the left, the newest with its photo first, their own news beside them. What you look at is in the address, so Back and a shared link both work. */
export function StoriesBrowser() {
  const params = useSearchParams();
  const query = (params.get("q") ?? "").trim();
  const topic = STORY_TOPICS.find((t) => t === params.get("topic")) ?? "All";
  const feed = FEEDS.find((f) => f === params.get("feed")) ?? "latest";
  const view = toStoryView(params.get("view"));
  const publicTeams = usePublicTeams();
  const who = findStory(publicTeams.find((id) => id === params.get("who")) ?? "");

  const { following } = useFollowing();
  const talk = useTalkPerTeam();
  const wide = useSyncExternalStore(onWide, () => matchMedia(WIDE).matches, () => true);
  const card = useRef<HTMLElement>(null);
  const opener = useRef<HTMLElement | null>(null);

  const go = (changes: Record<string, string | null>, how: "pushState" | "replaceState" = "replaceState") => {
    const next = new URLSearchParams(params.toString());
    for (const [name, value] of Object.entries(changes)) {
      if (value) next.set(name, value);
      else next.delete(name);
    }
    const asked = next.toString();
    window.history[how](null, "", asked ? `/stories?${asked}` : "/stories");
  };
  const openProject = (id: string) => {
    opener.current = document.activeElement as HTMLElement;
    go({ who: id }, who ? "replaceState" : "pushState");
  };
  const close = () => {
    go({ who: null });
    opener.current?.focus({ preventScroll: true });
    opener.current = null;
  };

  useEffect(() => {
    if (!who || !wide) return;
    if (opener.current) card.current?.focus({ preventScroll: true });
    const escape = (e: KeyboardEvent) => e.key === "Escape" && !e.defaultPrevented && close();
    addEventListener("keydown", escape);
    return () => removeEventListener("keydown", escape);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [who, wide]);

  const { stories, guessed } = useMemo(() => findStories(query, topic), [query, topic]);
  const shown = useMemo((): (Partial<Trending> & Pick<Trending, "story">)[] => {
    const hot = feed === "trending" ? trendingStories(stories, talk, publicTeams) : [];
    // When nothing is trending here, the latest stand in.
    return hot.length ? hot : stories.filter((s) => feed !== "following" || following.includes(s.id)).sort(newestFirst).map((story) => ({ story }));
  }, [stories, talk, feed, following, publicTeams]);
  /** The views draw again when this changes, so it only does when it must. */
  const inView = useMemo(() => shown.map((s) => s.story), [shown]);

  const place = [query && `“${query}”`, topic !== "All" && topic].filter(Boolean).join(" in ");
  const note = !shown.length
    ? feed === "following" && stories.length > 0
      ? "Nothing here from the projects you follow."
      : `No stories match ${place}.`
    : guessed
      ? `Nothing says “${query}”. These are the closest.`
      : feed === "trending" && !shown[0].why && `Nothing is trending in ${place} right now. These are the latest.`;

  return (
    <div className="stories">
      <h1 className="sr-only">Stories</h1>
      <div className="stories-tools">
        <FeedTabs
          label="Which stories"
          tabs={[
            { id: "latest", label: "Latest" },
            { id: "trending", label: "Trending" },
            { id: "following", label: "Following", count: following.length },
          ]}
          value={feed}
          onChange={(next) => go({ feed: next === "latest" ? null : next })}
        />
        <ViewSwitcher view={view} onChange={(next) => go({ view: next === "list" ? null : next, who: null })} />
        <div className="stories-topics" role="group" aria-label="Topic" data-tour="topics">
          {query && (
            <button type="button" aria-label={`Clear the search for ${query}`} onClick={() => go({ q: null })} className={buttonVariants({ variant: "plain" })}>
              “{query}” <X aria-hidden="true" />
            </button>
          )}
          {STORY_TOPICS.map((t) => (
            <button key={t} type="button" aria-pressed={topic === t} onClick={() => go({ topic: t === "All" ? null : t })} className={buttonVariants({ variant: "plain" })}>
              {t !== "All" && <CommunityIcon name={t.toLowerCase()} />}
              {t}
            </button>
          ))}
        </div>
      </div>
      {note && (feed !== "following" || following.length > 0) && (
        <p className="stories-note" role="status">
          {note}
        </p>
      )}

      <div data-tour="stories">
        {feed === "following" && !shown.length ? (
          <PickProjects />
        ) : view !== "list" ? (
          shown.length > 0 && (
            <div className="stories-panel">
              <StoryViewPanel view={view} stories={inView} />
            </div>
          )
        ) : (
          shown.length > 0 && (
            <div className="stories-both">
              <div className="stories-list">
                {shown.map((s, i) => (
                  <StoryRow key={s.story.id} {...s} lead={i === 0} open={who?.id === s.story.id} onOpen={openProject} />
                ))}
              </div>
              <aside>
                {who && wide ? (
                  <ProjectCard ref={card} story={who} onClose={close} />
                ) : (
                  <StoriesNews
                    key={`${feed}${topic}${query}`}
                    board={topic === "All" ? undefined : storyBoard(stories[0])}
                    teams={query || feed === "following" ? shown.map((s) => s.story.id) : undefined}
                    busy={feed === "trending"}
                  />
                )}
              </aside>
            </div>
          )
        )}
        {feed === "following" && shown.length > 0 && view === "list" && <PickProjects />}
        {shown.length > 0 && (view === "list" || view === "magazine") && <p className="photo-credit">Satellite photos contain modified Copernicus Sentinel data.</p>}
      </div>
      <ProjectSheet story={wide ? undefined : who} onClose={close} />
    </div>
  );
}

/** The same project card, slid up from the bottom of a small screen. */
function ProjectSheet({ story, onClose }: { story?: Story; onClose: () => void }) {
  // Keeps showing the last one while it slides away.
  const last = useRef(story);
  if (story) last.current = story;
  const shown = story ?? last.current;
  return (
    <Drawer open={Boolean(story)} onOpenChange={(open) => !open && onClose()} shouldScaleBackground={false}>
      <DrawerContent className="project-sheet" aria-describedby={undefined}>
        <DrawerTitle className="sr-only">{shown?.by}</DrawerTitle>
        {shown && <ProjectCard story={shown} onClose={onClose} />}
      </DrawerContent>
    </Drawer>
  );
}
