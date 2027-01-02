import type { Metadata } from "next";

export const metadata: Metadata = { title: "Events", description: "Live events, trips, meetings and world days, day by day." };

/** Only names the page. The page itself runs in the browser, so it cannot say its own name. */
export default function EventsLayout({ children }: { children: React.ReactNode }) {
  return children;
}
