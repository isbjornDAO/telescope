"use client";

import dynamic from "next/dynamic";
import { AppWindow, BookOpen, CalendarRange, Globe2, List, Waypoints } from "lucide-react";
import { VIEW_NAMES, type StoryView } from "@/lib/explore/views";
import type { Story } from "@/lib/stories";

const loading = () => <p className="p-16 text-center text-sm text-muted-foreground">Loading…</p>;

/** Each view loads its own library, only when someone opens it. */
const VIEWS = {
  globe: dynamic(() => import("./globe-view"), { ssr: false, loading }),
  web: dynamic(() => import("./web-view"), { ssr: false, loading }),
  timeline: dynamic(() => import("./timeline-view"), { ssr: false, loading }),
  magazine: dynamic(() => import("./magazine-view"), { ssr: false, loading }),
  desktop: dynamic(() => import("./desktop-view"), { ssr: false, loading }),
};

const ICONS = { list: List, globe: Globe2, web: Waypoints, timeline: CalendarRange, magazine: BookOpen, desktop: AppWindow };
const BUTTONS: { id: StoryView; label: string }[] = [{ id: "list", label: "List" }, ...VIEW_NAMES];

export function ViewSwitcher({ view, onChange }: { view: StoryView; onChange: (view: StoryView) => void }) {
  return (
    <div className="min-w-0 max-w-full -mb-1 pb-1 flex gap-1.5 overflow-x-auto sm:flex-wrap sm:overflow-visible [scrollbar-width:none] [&>*]:shrink-0" role="group" aria-label="View" data-tour="views">
      {BUTTONS.map(({ id, label }) => {
        const Icon = ICONS[id];
        return (
        <button
          key={id}
          type="button"
          aria-pressed={view === id}
          onClick={() => onChange(id)}
          className={`retro-btn px-3 min-h-10 text-xs font-bold gap-1.5 ${view === id ? "retro-btn-blue" : "retro-btn-gray"}`}
        >
          <Icon className="h-4 w-4" /> {label}
        </button>
        );
      })}
    </div>
  );
}

export function StoryViewPanel({ view, stories }: { view: Exclude<StoryView, "list">; stories: Story[] }) {
  const View = VIEWS[view];
  return <View stories={stories} />;
}
