"use client";

import { useEffect, useRef } from "react";
import { useRouter } from "next/navigation";
import WinBox from "winbox/src/js/winbox.js";
import "winbox/dist/css/winbox.min.css";
import "./explore.css";
import { satThumb } from "@/lib/sightings";
import type { Story } from "@/lib/stories";

export default function DesktopView({ stories }: { stories: Story[] }) {
  const windows = useRef(new Map<string, WinBox>());
  const router = useRouter();

  useEffect(() => {
    const open = windows.current;
    return () => {
      open.forEach((w) => w.close(true));
      open.clear();
    };
  }, [stories]);

  const show = (story: Story) => {
    const existing = windows.current.get(story.id);
    if (existing) return void existing.focus();

    const body = document.createElement("div");
    body.className = "explore-window";
    const picture = new Image();
    picture.src = satThumb(story.id);
    picture.alt = "";
    const title = document.createElement("h3");
    title.textContent = story.head;
    const dek = document.createElement("p");
    dek.textContent = story.dek;
    const link = document.createElement("a");
    link.href = `/stories/${story.id}`;
    link.textContent = "Read the story";
    link.onclick = (e) => {
      if (e.metaKey || e.ctrlKey) return;
      e.preventDefault();
      router.push(link.pathname);
    };
    body.append(picture, title, dek, link);

    const small = innerWidth < 640;
    const step = windows.current.size % 4;
    const width = Math.min(360, innerWidth * 0.84);
    const height = Math.min(430, innerHeight * 0.66);
    const win = new WinBox({
        title: story.cat,
        mount: body,
        class: ["no-full", "no-max"],
        index: 60, // above the page, whose content sits at 20
        width,
        height,
        x: small ? innerWidth * 0.06 + step * 12 : Math.min(innerWidth - width - 16, innerWidth * 0.3 + step * 90),
        y: Math.min(innerHeight - height - 16, 90 + step * 36),
        onclose: () => {
          windows.current.delete(story.id);
          return false;
        },
    });
    windows.current.set(story.id, win);
    win.focus();
  };

  return (
    <div className="explore-night p-3 sm:p-5">
      <ul className="grid grid-cols-[repeat(auto-fill,minmax(92px,1fr))] gap-x-2 gap-y-4 min-h-[360px] content-start">
        {stories.map((s) => (
          <li key={s.id}>
            <button type="button" onClick={() => show(s)} className="w-full rounded p-1.5 text-center text-xs font-bold leading-tight text-white hover:bg-white/15">
              {/* eslint-disable-next-line @next/next/no-img-element */}
              <img src={satThumb(s.id)} alt="" className="mx-auto mb-1.5 h-14 w-[86px] rounded-md object-cover ring-2 ring-white/80" />
              {s.by}
            </button>
          </li>
        ))}
      </ul>
      <p className="mx-auto mt-3 text-center text-xs text-sky-100">Tap a picture to open its window. Drag the bar to move it.</p>
    </div>
  );
}
