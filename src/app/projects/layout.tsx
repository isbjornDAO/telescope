import type { Metadata } from "next";
import type { ReactNode } from "react";

/** The page itself runs in the browser, so its name for the tab and for links is given here. */
export const metadata: Metadata = { title: "Projects", description: "Climate projects on a map of the Earth, by topic. A bigger circle means a bigger number, each with its source." };

export default function ProjectsLayout({ children }: { children: ReactNode }) {
  return children;
}
