"use client";

import { useLayoutEffect, useMemo, useRef, useState, useSyncExternalStore, type CSSProperties } from "react";
import { createPortal } from "react-dom";
import { Link } from "next-view-transitions";
import { PageFlip } from "page-flip";
import "./explore.css";
import { TeamMark } from "@/components/mark";
import { OrgLink } from "@/components/organisation/org-link";
import { StoryPhoto } from "@/components/stories/story-photo";
import { Button, buttonVariants } from "@/components/ui/button";
import type { Story } from "@/lib/stories";

type Book = PageFlip & { flip(page: number): void; getRender(): { render(): void } };

const TWO_PAGES = "(min-width: 768px)";
const whenItChanges = (tell: () => void) => {
  const query = matchMedia(TWO_PAGES);
  query.addEventListener("change", tell);
  return () => query.removeEventListener("change", tell);
};

export default function MagazineView({ stories }: { stories: Story[] }) {
  const box = useRef<HTMLDivElement>(null);
  const book = useRef<Book | null>(null);
  const [page, setPage] = useState(0);
  const side = useSyncExternalStore(whenItChanges, () => matchMedia(TWO_PAGES).matches) ? 2 : 1;

  /** Who is inside, then a page for each, then one more if a side would be empty. The library moves the pages; what is on them is ours. */
  const pages = useMemo(() => {
    const count = stories.length + 1;
    return Array.from({ length: count + (count % 2) }, () => document.createElement("div"));
  }, [stories]);

  useLayoutEffect(() => {
    const el = box.current;
    if (!el) return;
    const calm = matchMedia("(prefers-reduced-motion: reduce)").matches;
    const width = el.clientWidth / side;
    for (const p of pages) p.className = "explore-page";
    const paper = el.appendChild(document.createElement("div"));
    const magazine = new PageFlip(paper, {
      size: "stretch",
      width,
      height: el.clientHeight,
      minWidth: side === 1 ? width : 100,
      usePortrait: side === 1,
      autoSize: false,
      maxShadowOpacity: 0.3,
      flippingTime: calm ? 1 : 800,
      showPageCorners: !calm,
    } as ConstructorParameters<typeof PageFlip>[1]) as Book;
    magazine.loadFromHTML(pages);
    magazine.on("flip", (e) => setPage(Number(e.data)));
    // A swipe turns the page from anywhere, slow or quick. The library ignores one that starts on a name and turns a slow one the wrong way.
    let [x, y] = [0, 0];
    paper.addEventListener("touchstart", (e) => {
      [x, y] = [e.touches[0].clientX, e.touches[0].clientY];
      e.stopPropagation();
    }, { capture: true, passive: true });
    paper.addEventListener("touchend", (e) => {
      const { clientX, clientY } = e.changedTouches[0];
      const across = clientX - x;
      if (Math.abs(across) < Math.max(40, Math.abs(clientY - y))) return; // a tap, or a scroll
      if (across < 0) magazine.flipNext();
      else magazine.flipPrev();
    });
    book.current = magazine;
    setPage(0);
    return () => {
      book.current = null;
      magazine.getRender().render = () => {}; // it never stops drawing by itself
      magazine.destroy();
    };
  }, [pages, side]);

  const on = Math.floor(page / side);
  const last = Math.ceil(pages.length / side) - 1;
  return (
    <>
      <div ref={box} className="explore-book" />
      {pages.map((el, i) => {
        const story = stories[i - 1];
        return createPortal(
          story ? (
            <article className="explore-story">
              <OrgLink id={story.id} className="explore-who"><TeamMark team={story} /> <b>{story.by}</b></OrgLink>
              <p className="explore-number">
                <StoryPhoto story={story} sizes="(min-width: 768px) 560px, 100vw" />
                <span><b>{story.num}</b> {story.unit}</span>
              </p>
              <h3>{story.head}</h3>
              <p>{story.dek}</p>
              <Link href={`/stories/${story.id}`} className={buttonVariants({ variant: "link" })}>Read the story</Link>
            </article>
          ) : i ? (
            <div className="explore-cover">
              <h2>What are you building?</h2>
              <Link href="/community" className={buttonVariants({ variant: "sky" })}>Tell the community</Link>
            </div>
          ) : (
            <div className="explore-cover">
              <h2>Climate solutions that work</h2>
              <ul className="explore-all" style={{ "--rows": Math.ceil(stories.length / (stories.length > 8 ? 2 : 1)) } as CSSProperties}>
                {stories.map((s, n) => (
                  <li key={s.id}>
                    <button type="button" className="explore-who" onClick={() => book.current?.flip(n + 1)}><TeamMark team={s} /> <b>{s.by}</b></button>
                  </li>
                ))}
              </ul>
            </div>
          ),
          el,
          `${i}`
        );
      })}
      <div className="explore-hint">
        <span aria-live="polite">Page {on + 1} of {last + 1}</span>
        <span className="flex gap-2">
          <Button type="button" variant="sky" size="sm" disabled={on === 0} onClick={() => book.current?.flipPrev()}>Back</Button>
          <Button type="button" size="sm" disabled={on === last} onClick={() => book.current?.flipNext()}>Turn page</Button>
        </span>
      </div>
    </>
  );
}
