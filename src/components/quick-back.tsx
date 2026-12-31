"use client";

import { useEffect, useRef } from "react";
import { usePathname } from "next/navigation";

/**
 * Keeps the Back button quick.
 *
 * After every Back, the page-turn effect (next-view-transitions) holds the page still until a new path arrives. When only
 * the part after the "?" changed, none ever does, and nothing answers for four seconds. So those go without the effect.
 */
export function QuickBack() {
  const path = usePathname();
  const here = useRef(path);
  useEffect(() => {
    here.current = path;
  }, [path]);

  useEffect(() => {
    if (!("startViewTransition" in document)) return;
    const back = () => {
      if (window.location.pathname !== here.current) return;
      const page = document as unknown as { startViewTransition?: (update: () => unknown) => void };
      page.startViewTransition = (update) => void update();
      // Once everyone has heard of this Back, the browser's own comes through again.
      setTimeout(() => delete page.startViewTransition);
    };
    // "true": before the effect hears of it.
    window.addEventListener("popstate", back, true);
    return () => window.removeEventListener("popstate", back, true);
  }, []);

  return null;
}
