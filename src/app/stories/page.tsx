import type { Metadata } from "next";
import { toStoryView } from "@/lib/explore/views";
import { StoriesBrowser } from "@/components/stories/stories-browser";

export const metadata: Metadata = {
  title: "Stories",
  description: "Climate solutions that are working, each with a sourced number.",
};

export default function StoriesPage({ searchParams }: { searchParams: { q?: string | string[]; view?: string | string[] } }) {
  const q = typeof searchParams.q === "string" ? searchParams.q : "";
  return <StoriesBrowser key={q} initialQuery={q} initialView={toStoryView(searchParams.view)} />;
}
