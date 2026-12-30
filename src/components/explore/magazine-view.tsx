"use client";

import { useEffect, useRef, useState } from "react";
import { useRouter } from "next/navigation";
import { PageFlip } from "page-flip";
import "./explore.css";
import { artUrl } from "@/lib/explore/stories";
import { STORIES, type Story } from "@/lib/stories";

const element = (tag: string, text = "", className = "") => {
  const el = document.createElement(tag);
  el.textContent = text;
  el.className = className;
  return el;
};

const picture = (art: string) => {
  const img = new Image();
  img.src = artUrl(art);
  img.alt = "";
  img.draggable = false;
  return img;
};

function cover(title: string, line: string, art: string) {
  const page = element("div", "", "explore-page explore-cover");
  page.dataset.density = "hard";
  page.append(element("h2", title), element("p", line), picture(art));
  return page;
}

function storyPage(story: Story) {
  const page = element("div", "", "explore-page");
  const link = element("a", "Read the story") as HTMLAnchorElement;
  link.href = `/stories/${story.id}`;
  link.dataset.story = story.id;
  page.append(
    picture(story.art),
    element("small", `${story.cat} · ${story.place}`),
    element("h3", story.head),
    element("p", story.dek),
    element("strong", `${story.num} ${story.unit}`),
    link
  );
  return page;
}

export default function MagazineView({ stories }: { stories: Story[] }) {
  const box = useRef<HTMLDivElement>(null);
  const flip = useRef<PageFlip | null>(null);
  const router = useRouter();
  const [page, setPage] = useState(0);

  useEffect(() => {
    const el = box.current;
    if (!el) return;
    // The library takes over the element it is given, so it gets one React does not own.
    const book = document.createElement("div");
    el.append(book);
    const wide = el.clientWidth > 720;
    const width = Math.min(400, wide ? el.clientWidth / 2 - 8 : el.clientWidth - 4);
    const pages = [
      cover("Climate solutions that work", "Telescope", stories[0]?.art ?? STORIES[0].art),
      ...stories.map(storyPage),
      cover("What are you building?", "Tell the forum", "ice"),
    ];
    book.append(...pages);
    const magazine = new PageFlip(book, {
      width,
      height: Math.max(500, Math.min(560, width * 1.42)),
      usePortrait: !wide,
      showCover: true,
      maxShadowOpacity: 0.3,
      flippingTime: matchMedia("(prefers-reduced-motion: reduce)").matches ? 1 : 800,
      mobileScrollSupport: true,
      clickEventForward: true,
    });
    magazine.loadFromHTML(pages);
    magazine.on("flip", (e) => setPage(Number(e.data)));
    flip.current = magazine;
    setPage(0);

    const open = (e: MouseEvent) => {
      const id = e.target instanceof HTMLElement ? e.target.dataset.story : undefined;
      if (!id || e.metaKey || e.ctrlKey) return;
      e.preventDefault();
      router.push(`/stories/${id}`);
    };
    el.addEventListener("click", open);
    return () => {
      el.removeEventListener("click", open);
      flip.current = null;
      magazine.destroy();
      el.replaceChildren();
    };
  }, [stories, router]);

  return (
    <div className="bg-[#2453a8] p-4 space-y-3 overflow-hidden">
      <div ref={box} className="mx-auto flex max-w-[820px] justify-center" />
      <div className="flex items-center justify-center gap-3 text-white">
        <button type="button" className="retro-btn retro-btn-gray px-4 min-h-10 text-xs" disabled={page === 0} onClick={() => flip.current?.flipPrev()}>
          Back
        </button>
        <span className="text-xs tabular-nums" aria-live="polite">
          {page === 0 ? "Cover" : `Page ${Math.min(page, stories.length + 1)}`}
        </span>
        <button type="button" className="retro-btn retro-btn-gray px-4 min-h-10 text-xs" disabled={page > stories.length} onClick={() => flip.current?.flipNext()}>
          Turn page
        </button>
      </div>
    </div>
  );
}
