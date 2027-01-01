"use client";

import { useEffect, useRef } from "react";
import Link from "next/link";
import { ringOn } from "@/components/community/person-card";
import { OrgTick } from "@/components/organisation/confirmed";
import { TeamMark } from "@/components/mark";
import { RetroPixelAvatar } from "@/components/retro-pixel-avatar";
import { Tick } from "@/components/tick";
import { useExperts, usePublicTeams } from "@/hooks/use-forum";
import { useWorldSession } from "@/hooks/use-world";
import { useFollowing } from "@/lib/follow";
import { STORIES, storyBoard } from "@/lib/stories";

/** Pixels a second. */
const PACE = 9;
/** Fewer than this is no row. */
const FEW = 3;

/** Accounts to follow, drifting by. Verified people first, then the organisations. */
export function Recommended({ board }: { board?: string }) {
  const row = useDrift();
  const { follows, toggle } = useFollowing();
  const { me } = useWorldSession();
  const people = new Map(useExperts(board).flatMap(({ first: { author } }) => (author.address && author.verified ? [[author.address, author] as const] : [])));
  const publicTeams = usePublicTeams();
  const teams = STORIES.filter((s) => publicTeams.includes(s.id) && (!board || storyBoard(s) === board));
  const all = [
    ...Array.from(people, ([id, p]) => ({ id, name: p.name, href: `/profile/${id}`, face: <><span className="ringed" data-ring={ringOn(p)}><RetroPixelAvatar face avatarUrl={p.avatar} seed={id} size={56} alt="" /></span><Tick kind="person" size={20} /></> })),
    ...teams.map((team) => ({ id: team.id, name: team.by, href: `/organisations/${team.id}`, face: <><TeamMark team={team} /><OrgTick id={team.id} size={20} /></> })),
  ].filter(({ id }) => id.toLowerCase() !== me?.address?.toLowerCase());
  if (all.length < FEW) return null;
  return (
    <section className="recommended" aria-labelledby="recommended">
      <h2 id="recommended">Who to follow</h2>
      <ul ref={row}>
        {all.map(({ id, name, href, face }) => (
          <li key={id}>
            <Link href={href}>
              <span>{face}</span>
              <b>{name}</b>
            </Link>
            <button type="button" aria-pressed={follows(id)} aria-label={`Follow ${name}`} onClick={() => void toggle(id)}>{follows(id) ? "Following" : "Follow"}</button>
          </li>
        ))}
      </ul>
    </section>
  );
}

/** Moves a row very slowly from end to end and back. It waits under a mouse or a focused link, and stops once somebody swipes it. */
function useDrift() {
  const row = useRef<HTMLUListElement>(null);
  useEffect(() => {
    const el = row.current;
    const less = matchMedia("(prefers-reduced-motion: reduce)");
    if (!el) return;
    let [frame, last, at, way] = [0, 0, el.scrollLeft, 1];
    let [over, focused, seen] = [false, false, false];
    const step = (now: number) => {
      const passed = Math.min(now - last, 100) / 1000;
      last = now;
      const end = el.scrollWidth - el.clientWidth;
      if (over || focused || less.matches || end <= 0) at = el.scrollLeft;
      else {
        at = Math.min(end, Math.max(0, at + way * PACE * passed));
        if (at === end) way = -1;
        if (at === 0) way = 1;
        el.scrollLeft = at;
      }
      frame = requestAnimationFrame(step);
    };
    const run = () => {
      cancelAnimationFrame(frame);
      if (seen) frame = requestAnimationFrame((now) => ((last = now), step(now)));
    };
    const watch = new IntersectionObserver(([e]) => ((seen = e.isIntersecting), run()));
    watch.observe(el);
    const done = new AbortController();
    const on = (type: string, act: (e: Event) => void) => el.addEventListener(type, act, { signal: done.signal, passive: true });
    const stop = () => {
      done.abort();
      watch.disconnect();
      cancelAnimationFrame(frame);
    };
    on("mouseenter", () => (over = true));
    on("mouseleave", () => (over = false));
    on("focusin", () => (focused = true));
    on("focusout", () => (focused = false));
    on("touchstart", stop);
    return stop;
  }, []);
  return row;
}
