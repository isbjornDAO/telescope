"use client";

import { Compass } from "lucide-react";
import { Button } from "@/components/ui/button";
import "driver.js/dist/driver.css";

/** Runs only when asked. Nothing pops up by itself. */
export function TourButton() {
  const start = async () => {
    const { driver } = await import("driver.js");
    driver({
      showProgress: true,
      animate: !matchMedia("(prefers-reduced-motion: reduce)").matches,
      steps: [
        { element: "[data-tour=views]", popover: { title: "Change how you explore", description: "Same stories, five ways: a list, a globe, a web, a timeline or a magazine." } },
        { element: "[data-tour=feed]", popover: { title: "Latest, trending, following", description: "Trending is what people talk about now. Following is only the projects you follow." } },
        { element: "[data-tour=topics]", popover: { title: "Pick a topic", description: "Every view follows the topic you choose." } },
        { element: "[data-tour=search]", popover: { title: "Search", description: "Spelling does not have to be right." } },
        { element: "[data-tour=stories]", popover: { title: "Open one", description: "Every story names its project. Follow it, or talk about it right there." } },
      ],
    }).drive();
  };

  return (
    <Button type="button" onClick={start} variant="plain">
      <Compass className="h-4 w-4" /> Show me round
    </Button>
  );
}
