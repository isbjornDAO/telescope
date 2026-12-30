"use client";

import { Compass } from "lucide-react";
import "driver.js/dist/driver.css";

/** Runs only when asked. Nothing pops up by itself. */
export function TourButton() {
  const start = async () => {
    const { driver } = await import("driver.js");
    driver({
      showProgress: true,
      animate: !matchMedia("(prefers-reduced-motion: reduce)").matches,
      steps: [
        { element: "[data-tour=views]", popover: { title: "Change how you explore", description: "Same stories, six ways: a list, a globe, a web, a timeline, a magazine or a little desktop." } },
        { element: "[data-tour=topics]", popover: { title: "Pick a topic", description: "Every view follows the topic you choose." } },
        { element: "[data-tour=search]", popover: { title: "Search", description: "Spelling does not have to be right." } },
        { element: "[data-tour=stories]", popover: { title: "Open one", description: "Each story has its source, and a button to talk about it in the forum." } },
      ],
    }).drive();
  };

  return (
    <button type="button" onClick={start} className="retro-btn retro-btn-gray px-3 min-h-10 text-xs font-bold gap-1.5">
      <Compass className="h-4 w-4" /> Show me round
    </button>
  );
}
