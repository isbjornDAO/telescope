"use client";

import { useEffect, useRef } from "react";
import { usePathname } from "next/navigation";

type Start = (update?: () => unknown) => unknown;

/**
 * On Back, next-view-transitions holds the picture still until another page shows. When only the
 * ?query changed there is no other page, and everything freezes for four seconds. This lets
 * those through. For any page that keeps what you look at in its address.
 */
export function useCalmBack() {
  const pathname = usePathname();
  const here = useRef(pathname);
  useEffect(() => {
    here.current = pathname;
  }, [pathname]);
  useEffect(() => {
    const page = document as { startViewTransition?: Start };
    const real = page.startViewTransition?.bind(document);
    if (!real) return;
    const start: Start = (update) => {
      const stays = window.event?.type === "popstate" && location.pathname === here.current && !location.hash;
      return stays ? void update?.() : real(update);
    };
    Object.defineProperty(document, "startViewTransition", { configurable: true, value: start });
    return () => void Reflect.deleteProperty(document, "startViewTransition");
  }, []);
}
