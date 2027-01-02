"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { CalendarDays, Check, Hammer, Home } from "lucide-react";
import { CommunityIcon, shortName, useCommunities } from "@/components/community/communities";
import { Tick } from "@/components/tick";
import { FORUM_BOARDS } from "@/lib/forum-boards";

/** Four ways to look, then every category, always in the same order. The ones you follow carry a tick. */
export function Rail({ board, team, view }: { board?: string; team?: string; view?: "building" | "events" }) {
  const all = useCommunities();
  const official = usePathname() === "/community/organisations";
  const here = (on: boolean) => (on ? "page" : undefined);
  return (
    <nav className="rail" aria-label="Community">
      <ul>
        <li>
          <Link href="/community" scroll={false} aria-current={here(!board && !team && !view && !official)}>
            <Home aria-hidden="true" /> All posts
          </Link>
        </li>
        <li>
          <Link href="/community?view=events" scroll={false} aria-current={here(view === "events")}>
            <CalendarDays aria-hidden="true" /> Events
          </Link>
        </li>
        <li>
          <Link href="/community/organisations" aria-current={here(official)}>
            <i aria-hidden="true"><Tick kind="org" size={20} /></i> Official
          </Link>
        </li>
        <li>
          <Link href="/community?view=building" scroll={false} aria-current={here(view === "building")}>
            <Hammer aria-hidden="true" /> Building
          </Link>
        </li>
      </ul>
      <h2>Categories</h2>
      <ul>
        {FORUM_BOARDS.map(({ name, title }) => (
          <li key={name}>
            <Link href={`/community?board=${name}`} scroll={false} title={title} aria-current={here(board === name)}>
              <CommunityIcon name={name} /> {shortName(name)}
              {all.some((c) => c.name === name && c.joined) && <small><Check aria-hidden="true" /><span className="sr-only">You follow this</span></small>}
            </Link>
          </li>
        ))}
      </ul>
    </nav>
  );
}
