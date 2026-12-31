import type { Metadata } from "next";
import type { ReactNode } from "react";

/** The page itself runs in the browser, so its name for the tab and for links is given here. */
export const metadata: Metadata = { title: "Research", description: "Research with official organisations. Coming soon." };

export default function ResearchLayout({ children }: { children: ReactNode }) {
  return children;
}
