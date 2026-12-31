import type { Metadata } from "next";

export const metadata: Metadata = { title: "Calendar", description: "Live events, climate videos and live chat today, then trips, meetings and world days, day by day." };

/** Only names the page. The page itself runs in the browser, so it cannot say its own name. */
export default function CalendarLayout({ children }: { children: React.ReactNode }) {
  return children;
}
