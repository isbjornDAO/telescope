"use client";

import { useLayoutEffect, useMemo, useRef, type CSSProperties } from "react";
import { Link } from "next-view-transitions";
import ForceGraph, { type NodeObject } from "force-graph";
import "./explore.css";
import { TeamMark } from "@/components/mark";
import { TOPIC_COLOR } from "@/lib/topic-color";
import type { Story } from "@/lib/stories";

/** The middle of the web, a topic, or a project. */
interface Knot { id: string; topic?: string; story?: Story }

interface Dot extends NodeObject, Knot {
  id: string;
  x: number;
  y: number;
  li: HTMLElement;
  width: number;
  height: number;
  /** From the top of it down to where its line ends: the middle of the mark, with the name still to come. */
  top: number;
  home: { x: number; y: number };
}

const GAP = 8;

/** Projects on a ring, in topic order. Each topic halfway in. Then whatever still touches is nudged apart. Says whether it all fits. */
function arrange(dots: Dot[], width: number, height: number) {
  const projects = dots.filter((d) => d.story);
  const topics = dots.filter((d) => d.topic && !d.story);
  const cell = { x: Math.max(...projects.map((d) => d.width)) + GAP, y: Math.max(...projects.map((d) => d.height)) + GAP };
  const a = (Math.min(width, cell.x * (projects.length + 2)) - cell.x) / 2; // three projects do not need the whole width
  const b = (height - cell.y) / 2;
  const middle = projects[0].top - (cell.y - GAP) / 2; // names hang below, so the marks sit a little high
  const overlap = (m: Dot, n: Dot) => {
    const x = (m.width + n.width) / 2 + GAP - Math.abs(m.x - n.x);
    const y = (m.height + n.height) / 2 + GAP - Math.abs(m.y - m.top + m.height / 2 - (n.y - n.top + n.height / 2));
    return x > 0 && y > 0 ? { x, y } : null;
  };

  // A little more room where the topic changes.
  let steps = 0;
  const step = projects.map((d, i) => {
    if (i) steps += d.topic === projects[i - 1].topic ? 1 : 1.4;
    return steps;
  });
  steps += topics.length > 1 ? 1.4 : 1;

  // Round when there is room, square when it is tight, and turned to where the least touches.
  let least = Infinity;
  let spots: { x: number; y: number }[] = [];
  for (const corner of [2, 3, 5, 12]) {
    let length = 0;
    const ring = Array.from({ length: 721 }, () => ({ x: 0, y: 0, length: 0 }));
    ring.forEach((at, k) => {
      const [c, s] = [Math.cos((k * Math.PI) / 360), Math.sin((k * Math.PI) / 360)];
      at.x = a * Math.sign(c) * Math.abs(c) ** (2 / corner);
      at.y = b * Math.sign(s) * Math.abs(s) ** (2 / corner);
      if (k) length += Math.hypot((at.x - ring[k - 1].x) / cell.x, (at.y - ring[k - 1].y) / cell.y);
      at.length = length;
    });
    for (let turn = 0; turn < 1; turn += 1 / 48) {
      const tried = step.map((n) => ring.find((at) => at.length >= ((n / steps + turn) % 1) * length) ?? ring[0]);
      projects.forEach((d, i) => Object.assign(d, { x: tried[i].x, y: tried[i].y + middle }));
      let touching = corner / 5;
      projects.forEach((d, i) => projects.slice(0, i).forEach((e) => {
        const o = overlap(d, e);
        if (o) touching += Math.min(o.x, o.y);
      }));
      if (touching < least) [least, spots] = [touching, projects.map(({ x, y }) => ({ x, y }))];
    }
  }
  projects.forEach((d, i) => Object.assign(d, spots[i]));
  if (topics.length > 1)
    for (const t of topics) {
      const own = projects.filter((d) => d.topic === t.topic);
      t.x = (own.reduce((sum, d) => sum + d.x, 0) / own.length) * 0.52;
      t.y = (own.reduce((sum, d) => sum + d.y - middle, 0) / own.length) * 0.5 + middle;
    }
  dots[0].y = middle;

  const give = (d: Dot) => (d.story ? 0.15 : d.topic && topics.length > 1 ? 0.5 : 0);
  let worst = 0;
  for (let round = 0; round < 200; round++) {
    worst = 0;
    dots.forEach((m, i) => dots.slice(0, i).forEach((n) => {
      const o = overlap(m, n);
      if (!o) return;
      worst = Math.max(worst, Math.min(o.x, o.y));
      const way = o.x < o.y ? "x" : "y";
      const push = (Math.sign(m[way] - n[way] || 1) * o[way] * 0.6) / (give(m) + give(n));
      m[way] += push * give(m);
      n[way] -= push * give(n);
    }));
    for (const d of dots) {
      d.x = Math.max((d.width - width) / 2, Math.min((width - d.width) / 2, d.x));
      d.y = Math.max(d.top - height / 2, Math.min(height / 2 - d.height + d.top, d.y));
    }
  }
  return worst < GAP;
}

export default function WebView({ stories }: { stories: Story[] }) {
  const box = useRef<HTMLDivElement>(null);
  const list = useRef<HTMLUListElement>(null);
  /** Each topic is followed by its projects, so that is how the list reads out. One topic is its own middle. */
  const knots = useMemo<Knot[]>(() => {
    const topics = Array.from(new Set(stories.map((s) => s.cat)));
    return [
      ...(topics.length > 1 ? [{ id: "telescope" }] : []),
      ...topics.flatMap((topic) => [{ id: topic, topic }, ...stories.filter((s) => s.cat === topic).map((story) => ({ id: story.id, topic, story }))]),
    ];
  }, [stories]);

  // The graph draws the lines and lets you pull them. The marks and names are a real list, laid over it.
  useLayoutEffect(() => {
    const el = box.current;
    const items = Array.from(list.current?.children ?? []) as HTMLElement[];
    if (!el || !list.current) return;
    const { style } = list.current;
    let dots: Dot[] = [];
    const follow = () => dots.forEach((d) => void (d.li.style.transform = `translate(${d.x}px, ${d.y}px) translate(-50%, ${-d.top}px)`));
    const headline = document.createElement("div");

    const graph = new ForceGraph<Dot>(el)
      .backgroundColor("transparent")
      .enableZoomInteraction(false)
      .enablePanInteraction(false)
      .enableNodeDrag(matchMedia("(pointer: fine) and (prefers-reduced-motion: no-preference)").matches)
      .linkWidth(1.5)
      .linkColor(({ target }) => (typeof target === "object" && target.story ? `${TOPIC_COLOR[target.story.cat]}b3` : "#ffffff4d"))
      .nodeCanvasObject(() => {})
      .nodePointerAreaPaint((d, color, ctx) => {
        ctx.fillStyle = color;
        ctx.fillRect(d.x - d.width / 2, d.y - d.top, d.width, d.height);
      })
      .nodeLabel((d) => {
        headline.textContent = d.story?.head ?? "";
        return headline.innerHTML;
      })
      .showPointerCursor((d) => Boolean(d && "story" in d && d.story))
      .onNodeHover((d, last) => {
        last?.li.removeAttribute("data-over");
        if (d?.story) d.li.dataset.over = "";
      })
      .onNodeClick((d, event) => d.li.querySelector("a")?.dispatchEvent(new MouseEvent("click", event)))
      .onRenderFramePost(follow)
      .cooldownTime(1500)
      .d3Force("center", null)
      .d3Force("charge", null)
      .d3Force("home", () => dots.forEach((d) => {
        d.vx = (d.vx ?? 0) + (d.home.x - d.x) * 0.08;
        d.vy = (d.vy ?? 0) + (d.home.y - d.y) * 0.08;
      }));
    (graph.d3Force("link") as unknown as { distance(of: (line: { source: Dot; target: Dot }) => number): void }).distance(({ source, target }) =>
      Math.hypot(source.home.x - target.home.x, source.home.y - target.home.y)
    );

    const place = () => {
      dots = knots.map((knot, i) => {
        const li = items[i];
        const [width, height] = [li.offsetWidth, li.offsetHeight];
        const mark = li.querySelector<HTMLElement>(".mark-face");
        return { ...knot, li, width, height, top: (mark?.offsetHeight ?? height) / 2, x: 0, y: 0, home: { x: 0, y: 0 } };
      });
      // Only a narrow phone needs it any smaller.
      let scale = 1;
      while (!arrange(dots, el.clientWidth / scale, el.clientHeight / scale) && scale > 0.7) scale -= 0.05;
      for (const d of dots) d.home = { x: d.x, y: d.y };
      style.scale = `${scale}`;
      const links = dots.flatMap((d) => (d.story ? [{ source: d.story.cat, target: d.id }] : d.topic && knots[0].id === "telescope" ? [{ source: "telescope", target: d.id }] : []));
      graph.width(el.clientWidth).height(el.clientHeight).minZoom(scale).maxZoom(scale).zoom(scale).graphData({ nodes: dots, links });
      follow();
    };
    const resize = new ResizeObserver(place);
    [el, ...items].forEach((e) => resize.observe(e));
    return () => {
      resize.disconnect();
      graph._destructor();
      el.replaceChildren();
    };
  }, [knots]);

  return (
    <>
      <div className="explore-night explore-web">
        <div ref={box} aria-hidden="true" />
        <ul ref={list} aria-label="Projects, by topic" className={stories.length < 6 ? "explore-few" : undefined}>
          {knots.map(({ id, topic, story }) => (
            <li key={id}>
              {story ? (
                <Link href={`/stories/${id}`} className="explore-node">
                  <TeamMark team={story} /> <b>{story.by}</b> <span className="sr-only">{story.head}</span>
                </Link>
              ) : topic ? (
                <span className="explore-topic" style={{ "--tone": TOPIC_COLOR[topic] } as CSSProperties}>{topic}</span>
              ) : (
                // eslint-disable-next-line @next/next/no-img-element
                <span className="explore-topic explore-hub"><img src="/logos/telescope-mark-dark.svg" alt="Telescope" width={36} height={25} /></span>
              )}
            </li>
          ))}
        </ul>
      </div>
      <p className="explore-hint">Tap a project to read its story.</p>
    </>
  );
}
