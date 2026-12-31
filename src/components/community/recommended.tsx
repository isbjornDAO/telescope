"use client";

import { useEffect, useRef } from "react";
import Link from "next/link";
import { OrgTick } from "@/components/organisation/confirmed";
import { TeamMark } from "@/components/mark";
import { RetroPixelAvatar } from "@/components/retro-pixel-avatar";
import { Tick } from "@/components/tick";
import { useExperts, usePublicTeams } from "@/hooks/use-forum";
import { useFollowing } from "@/lib/follow";
import { STORIES, storyBoard } from "@/lib/stories";

/** Pixels a second. */
const PACE = 9;
/** Fewer than this is no row. */
const FEW = 3;

/** Accounts to follow, drifting by. Verified people first, then the organisations. */
export function Recommended({ board }: { board?: string }) {
  const row = useDrift();
  const { following, toggle } = useFollowing();
  const people = new Map(useExperts(board).flatMap(({ first: { author } }) => (author.address && author.verified ? [[author.address, author] as const] : [])));
  const publicTeams = usePublicTeams();
  const teams = STORIES.filter((s) => publicTeams.includes(s.id) && (!board || storyBoard(s) === board));
  if (teams.length + people.size < FEW) return null;
  return (
    <section className="recommended" aria-labelledby="recommended">
      <h2 id="recommended">Who to follow</h2>
      <ul ref={row}>
        {Array.from(people.values(), (p) => (
          <li key={p.address}>
            <Link href={`/profile/${p.address}`}>
              <span><RetroPixelAvatar face avatarUrl={p.avatar} seed={p.address!} size={56} alt="" /><Tick kind="person" size={20} /></span>
              <b>{p.name}</b>
            </Link>
            <small>{p.verified!.name}</small>
          </li>
        ))}
        {teams.map((team) => {
          const on = following.includes(team.id);
          return (
            <li key={team.id}>
              <Link href={`/organisations/${team.id}`}>
                <span><TeamMark team={team} /><OrgTick id={team.id} size={20} /></span>
                <b>{team.by}</b>
              </Link>
              <button type="button" aria-pressed={on} aria-label={`Follow ${team.by}`} onClick={() => toggle(team.id)}>{on ? "Following" : "Follow"}</button>
            </li>
          );
        })}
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
