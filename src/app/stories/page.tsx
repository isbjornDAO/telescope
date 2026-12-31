import type { Metadata } from "next";
import { redirect } from "next/navigation";
import { Suspense } from "react";
import { StoriesBrowser } from "@/components/stories/stories-browser";
import { STORY_TOPICS } from "@/lib/stories";

export const metadata: Metadata = {
  title: "Stories",
  description: "Climate solutions that are working, who is behind them, and a sourced number for each.",
};

/** What you look at is in the address, so the server draws the same page the visitor asked for. */
export const dynamic = "force-dynamic";

export default function StoriesPage({ searchParams }: { searchParams: { view?: string; topic?: string } }) {
  // The Earth moved to Build, where it shows the projects. Old links still find it.
  if (searchParams.view === "globe") {
    const topic = STORY_TOPICS.find((t) => t !== "All" && t === searchParams.topic);
    redirect(topic ? `/projects?topic=${topic.toLowerCase()}` : "/projects");
  }
  return (
    <Suspense>
      <StoriesBrowser />
    </Suspense>
  );
}
