"use client";

import { useEffect, useState } from "react";

const BACKGROUNDS = ["ffd36b", "5ef2c2", "7ad7ff", "ff9d76", "cfe6f3"];
const cache = new Map<string, string>();

async function draw(seed: string) {
  const [{ createAvatar }, lorelei] = await Promise.all([import("@dicebear/core"), import("@dicebear/lorelei")]);
  const uri = createAvatar(lorelei, { seed, backgroundColor: BACKGROUNDS }).toDataUri();
  cache.set(seed, uri);
  return uri;
}

/** A drawn face, always the same for the same seed. Made in the browser; the seed goes nowhere. */
export function useFace(seed: string | null) {
  const [face, setFace] = useState<string | null>(null);

  useEffect(() => {
    let live = true;
    setFace(seed ? cache.get(seed) ?? null : null);
    if (seed && !cache.has(seed)) draw(seed).then((uri) => live && setFace(uri)).catch(() => {});
    return () => {
      live = false;
    };
  }, [seed]);

  return face;
}
