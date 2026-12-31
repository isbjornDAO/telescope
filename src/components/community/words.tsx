"use client";

import { lazy, Suspense, useEffect, useLayoutEffect, useRef, useState } from "react";
import { isPlain } from "@/lib/forum/plain";

/** The Markdown reader is heavy, so it only loads for a post that uses it. */
const MarkedWords = lazy(() => import("./marked-words"));

const Plain = ({ text }: { text: string }) => (
  <>
    {text.split(/\n{2,}/).map((paragraph, i) => (
      <p key={i} className="whitespace-pre-line">{paragraph}</p>
    ))}
  </>
);

/** How tall a post stands before it folds, about twelve lines, and how much more it needs before folding is worth a tap. */
const FOLD = 288;
const WORTH = 96;

const useBeforePaint = typeof window === "undefined" ? useEffect : useLayoutEffect;

/** What somebody wrote. A long one folds, so one post never pushes the rest off the screen; `whole` shows all of it. */
export function Words({ children, whole }: { children: string; whole?: boolean }) {
  const box = useRef<HTMLDivElement>(null);
  const [long, setLong] = useState(false);
  const [opened, setOpened] = useState(false);

  useBeforePaint(() => {
    const words = box.current;
    if (!words || whole || opened) return;
    const measure = () => setLong(words.scrollHeight > FOLD + WORTH);
    measure();
    const watch = new ResizeObserver(measure);
    watch.observe(words);
    return () => watch.disconnect();
  }, [children, whole, opened]);

  const folded = long && !opened && !whole;
  const plain = <Plain text={children.trim()} />;
  return (
    <>
      <div ref={box} className="words" data-folded={folded || undefined} style={folded ? { maxHeight: FOLD } : undefined}>
        {isPlain(children) ? plain : <Suspense fallback={plain}><MarkedWords>{children}</MarkedWords></Suspense>}
      </div>
      {folded && (
        <button type="button" className="words-more" onClick={() => setOpened(true)}>
          Show more
        </button>
      )}
    </>
  );
}
