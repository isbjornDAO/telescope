"use client";

import { useEffect } from "react";

/** Lets Telescope be added to a home screen, and keeps the pages you opened for when there is no signal. */
export function OfflineReady() {
  useEffect(() => {
    if (process.env.NODE_ENV === "production" && "serviceWorker" in navigator)
      navigator.serviceWorker.register("/sw.js").catch(() => {});
  }, []);
  return null;
}
