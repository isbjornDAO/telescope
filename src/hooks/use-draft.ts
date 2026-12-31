"use client";

import { useCallback, useEffect, useState } from "react";

/** Words you have not posted yet. Signing in can reload the page, and they should still be there. */
export function useDraft(place: string) {
  const key = `telescope-draft-${place}`;
  const [text, setText] = useState("");
  useEffect(() => {
    try {
      setText(sessionStorage.getItem(key) ?? "");
    } catch {
      setText("");
    }
  }, [key]);
  const write = useCallback(
    (now: string) => {
      setText(now);
      try {
        if (now) sessionStorage.setItem(key, now);
        else sessionStorage.removeItem(key);
      } catch {
        // Private windows can refuse storage. The words are still in the box.
      }
    },
    [key]
  );
  return [text, write] as const;
}

const ANONYMOUS = "stayAnonymous";

/** Whether your name goes on what you post. Anonymous until you say otherwise, and the same in every box on the page. */
export function useAnonymous() {
  const [anonymous, setAnonymous] = useState(true);
  useEffect(() => {
    const read = () => {
      try {
        setAnonymous(localStorage.getItem(ANONYMOUS) !== "false");
      } catch {
        setAnonymous(true);
      }
    };
    read();
    addEventListener(ANONYMOUS, read);
    return () => removeEventListener(ANONYMOUS, read);
  }, []);
  const change = useCallback((now: boolean) => {
    setAnonymous(now);
    try {
      localStorage.setItem(ANONYMOUS, JSON.stringify(now));
      dispatchEvent(new Event(ANONYMOUS));
    } catch {
      // Kept for this box only.
    }
  }, []);
  return [anonymous, change] as const;
}
