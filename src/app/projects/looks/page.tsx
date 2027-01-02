import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { Looks } from "./looks";
import { isLiveSite } from "@/lib/live-site";

export const metadata: Metadata = { title: "Looks to pick from", robots: { index: false } };

/** Versions side by side, for Bear to pick from on a preview. Goes away once they are picked, and never shows on the live site. */
export default function LooksPage() {
  if (isLiveSite()) notFound();
  return <Looks />;
}
