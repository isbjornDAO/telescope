"use client";

import dynamic from "next/dynamic";
import { BookOpen, CalendarRange, Globe2, List, Waypoints } from "lucide-react";
import { VIEW_NAMES, type StoryView } from "@/lib/explore/views";
import type { Story } from "@/lib/stories";

const loading = () => <p className="explore-note" role="status">Loading…</p>;

/** Each view loads its own library, only when someone opens it. */
const VIEWS = {
  globe: dynamic(() => import("./globe-view"), { ssr: false, loading }),
  web: dynamic(() => import("./web-view"), { ssr: false, loading }),
  timeline: dynamic(() => import("./timeline-view"), { ssr: false, loading }),
  magazine: dynamic(() => import("./magazine-view"), { ssr: false, loading }),
};

const ICONS = { list: List, globe: Globe2, web: Waypoints, timeline: CalendarRange, magazine: BookOpen };
const BUTTONS: { id: StoryView; label: string }[] = [{ id: "list", label: "List" }, ...VIEW_NAMES];

export function ViewSwitcher({ view, onChange }: { view: StoryView; onChange: (view: StoryView) => void }) {
  return (
    <div className="views" role="group" aria-label="View" data-tour="views">
      {BUTTONS.map(({ id, label }) => {
        const Icon = ICONS[id];
        return (
          <button key={id} type="button" aria-pressed={view === id} aria-label={label} title={label} onClick={() => onChange(id)}>
            <Icon aria-hidden="true" /> <span>{label}</span>
          </button>
        );
      })}
    </div>
  );
}

/** Fills the panel: the view itself, then one line under it. */
export function StoryViewPanel({ view, stories }: { view: Exclude<StoryView, "list">; stories: Story[] }) {
  const View = VIEWS[view];
  if (!stories.length) return <p className="explore-note">No stories match. Try another word or topic.</p>;
  return <View stories={stories} />;
}
