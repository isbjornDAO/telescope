"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { Building2, Home } from "lucide-react";
import { CommunityIcon, useCommunities } from "@/components/community/communities";
import type { Filter } from "@/hooks/use-forum";
import { FORUM_BOARDS } from "@/lib/forum-boards";

/** One tap to any community. The ones you joined come first. */
export function Rail({ board, team }: Filter) {
  const joined = useCommunities().filter((c) => c.joined).map((c) => c.name);
  const onTeams = usePathname() === "/community/organisations";
  const link = ({ name, title }: { name: string; title: string }) => (
    <li key={name}>
      <Link href={`/community?board=${name}`} scroll={false} aria-current={board === name ? "page" : undefined}>
        <CommunityIcon name={name} /> {title}
      </Link>
    </li>
  );
  const mine = FORUM_BOARDS.filter((b) => joined.includes(b.name));
  return (
    <nav className="rail" aria-label="Communities">
      <ul>
        <li>
          <Link href="/community" scroll={false} aria-current={!board && !team && !onTeams ? "page" : undefined}>
            <i className="community-icon" aria-hidden="true"><Home /></i> All posts
          </Link>
        </li>
        <li>
          <Link href="/community/organisations" aria-current={onTeams ? "page" : undefined}>
            <i className="community-icon" aria-hidden="true"><Building2 /></i> Organisations
          </Link>
        </li>
      </ul>
      {mine.length > 0 && (
        <>
          <h2>Yours</h2>
          <ul>{mine.map(link)}</ul>
        </>
      )}
      <h2>Communities</h2>
      <ul>{FORUM_BOARDS.filter((b) => !joined.includes(b.name)).map(link)}</ul>
    </nav>
  );
}
