import type { Metadata } from "next";
import { StoriesBrowser } from "@/components/stories/stories-browser";

export const metadata: Metadata = {
  title: "Stories",
  description: "Climate solutions that are working, each with a sourced number.",
};

export default function StoriesPage({ searchParams }: { searchParams: { q?: string | string[] } }) {
  const q = typeof searchParams.q === "string" ? searchParams.q : "";
  return <StoriesBrowser key={q} initialQuery={q} />;
}
