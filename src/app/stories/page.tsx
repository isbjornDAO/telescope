import type { Metadata } from "next";
import { toStoryView } from "@/lib/explore/views";
import { StoriesBrowser, type StoryFeed } from "@/components/stories/stories-browser";

export const metadata: Metadata = {
  title: "Stories",
  description: "Climate solutions that are working, each with a sourced number.",
};

export default function StoriesPage({ searchParams }: { searchParams: { q?: string | string[]; view?: string | string[]; feed?: string | string[] } }) {
  const q = typeof searchParams.q === "string" ? searchParams.q : "";
  const feed: StoryFeed = searchParams.feed === "trending" || searchParams.feed === "following" ? searchParams.feed : "latest";
  return <StoriesBrowser key={q} initialQuery={q} initialView={toStoryView(searchParams.view)} initialFeed={feed} />;
}
