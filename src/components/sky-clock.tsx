"use client";

import { useEffect } from "react";
import { skyAt } from "@/lib/sky-time";

/** Sets the sky to the visitor's own time of day, and keeps it moving. */
export function SkyClock() {
  useEffect(() => {
    const set = () => {
      const now = new Date();
      const sky = skyAt(now.getHours() + now.getMinutes() / 60);
      for (const [name, value] of Object.entries(sky)) document.documentElement.style.setProperty(name, value);
    };
    set();
    const timer = setInterval(set, 60_000);
    return () => clearInterval(timer);
  }, []);
  return null;
}
