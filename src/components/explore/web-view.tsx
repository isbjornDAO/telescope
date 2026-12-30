"use client";

import { useEffect, useRef } from "react";
import { useRouter } from "next/navigation";
import ForceGraph, { type NodeObject } from "force-graph";
import { artUrl, TOPIC_COLOR } from "@/lib/explore/stories";
import type { Story } from "@/lib/stories";

interface Dot extends NodeObject {
  id: string;
  label?: string;
  story?: Story;
  picture?: HTMLImageElement;
  radius: number;
  color: string;
}

export default function WebView({ stories }: { stories: Story[] }) {
  const box = useRef<HTMLDivElement>(null);
  const router = useRouter();

  useEffect(() => {
    const el = box.current;
    if (!el) return;
    const topics = Array.from(new Set(stories.map((s) => s.cat)));
    const nodes: Dot[] = [
      { id: "telescope", label: "Telescope", radius: 25, color: "#2453a8" },
      ...topics.map((t) => ({ id: `topic:${t}`, label: t, radius: 17, color: TOPIC_COLOR[t] ?? "#fff" })),
      ...stories.map((story) => {
        const picture = new Image();
        picture.src = artUrl(story.art);
        return { id: story.id, story, picture, radius: 19, color: "#fff" };
      }),
    ];
    const links = [
      ...topics.map((t) => ({ source: "telescope", target: `topic:${t}` })),
      ...stories.map((s) => ({ source: `topic:${s.cat}`, target: s.id })),
    ];
    const hint = document.createElement("div");

    const graph = new ForceGraph<Dot>(el)
      .width(el.clientWidth)
      .height(el.clientHeight)
      .backgroundColor("rgba(0,0,0,0)")
      .graphData({ nodes, links })
      .linkColor(() => "#5d87a1")
      .linkWidth(1.5)
      .enableZoomInteraction((e) => e.ctrlKey || e.metaKey || e.type !== "wheel")
      .nodeLabel((n) => {
        hint.textContent = n.story?.head ?? "";
        return hint.innerHTML;
      })
      .nodeCanvasObject((n, ctx) => {
        const { x = 0, y = 0, radius: r } = n;
        ctx.save();
        ctx.beginPath();
        ctx.arc(x, y, r, 0, 7);
        ctx.fillStyle = n.color;
        ctx.fill();
        if (n.picture?.complete && n.picture.naturalWidth) {
          ctx.clip();
          ctx.drawImage(n.picture, x - r * 1.6, y - r, r * 3.2, r * 2);
        }
        ctx.restore();
        ctx.beginPath();
        ctx.arc(x, y, r, 0, 7);
        ctx.lineWidth = 2;
        ctx.strokeStyle = "#0e1c26";
        ctx.stroke();
        if (n.label) {
          ctx.font = "800 8.5px sans-serif";
          const fits = Math.min(8.5, (8.5 * r * 1.7) / ctx.measureText(n.label).width);
          ctx.font = `800 ${fits}px sans-serif`;
          ctx.textAlign = "center";
          ctx.textBaseline = "middle";
          ctx.fillStyle = n.id === "telescope" ? "#fff" : "#0e1c26";
          ctx.fillText(n.label, x, y);
        }
      })
      .nodePointerAreaPaint((n, color, ctx) => {
        ctx.fillStyle = color;
        ctx.beginPath();
        ctx.arc(n.x ?? 0, n.y ?? 0, 22, 0, 7);
        ctx.fill();
      })
      .onNodeClick((n) => {
        if (n.story) router.push(`/stories/${n.story.id}`);
        else graph.centerAt(n.x, n.y, 600).zoom(2.2, 600);
      });
    graph.d3Force("charge")?.strength(-260);
    (graph.d3Force("link") as unknown as { distance(n: number): void }).distance(46);
    // Settle out of sight first, so the web arrives whole and in view.
    graph.warmupTicks(120).cooldownTime(1500);
    let fitted = false;
    const fit = window.setTimeout(() => {
      fitted = true;
      graph.zoomToFit(0, el.clientWidth < 600 ? 14 : 40);
    }, 60);
    graph.onEngineStop(() => {
      if (fitted) graph.zoomToFit(400, el.clientWidth < 600 ? 14 : 40);
      fitted = false; // once, so it never fights someone who is dragging
    });
    const resize = new ResizeObserver(() => graph.width(el.clientWidth).height(el.clientHeight));
    resize.observe(el);
    return () => {
      clearTimeout(fit);
      resize.disconnect();
      graph._destructor();
      el.replaceChildren();
    };
  }, [stories, router]);

  return (
    <div className="bg-[#e4f2fa] dark:bg-[#16222c]">
      <div ref={box} className="h-[min(620px,70vh)] w-full overflow-hidden" role="img" aria-label="Stories joined by topic. The list view has the same stories as links." />
      <p className="mx-auto px-4 pb-3 text-center text-xs text-muted-foreground">Drag a story to move it. Tap it to open.</p>
    </div>
  );
}
