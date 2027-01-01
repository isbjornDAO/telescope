import type { Metadata } from "next";
import type { ReactNode } from "react";

/** The page itself runs in the browser, so its name for the tab and for links is given here. */
export const metadata: Metadata = { title: "Tournaments", description: "For projects already making a difference: prove a result, grow it, and win votes." };

export default function TournamentsLayout({ children }: { children: ReactNode }) {
  return children;
}
