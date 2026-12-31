import type { Metadata } from "next";
import { Suspense } from "react";
import { StoriesBrowser } from "@/components/stories/stories-browser";

export const metadata: Metadata = {
  title: "Stories",
  description: "Climate solutions that are working, who is behind them, and a sourced number for each.",
};

/** What you look at is in the address, so the server draws the same page the visitor asked for. */
export const dynamic = "force-dynamic";

export default function StoriesPage() {
  return (
    <Suspense>
      <StoriesBrowser />
    </Suspense>
  );
}
