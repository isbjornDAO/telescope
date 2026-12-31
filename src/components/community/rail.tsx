"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { Clock, Hammer, Home, Lock } from "lucide-react";
import { CommunityIcon, shortName, useCommunities } from "@/components/community/communities";
import { Tick } from "@/components/tick";
import { FORUM_BOARDS } from "@/lib/forum-boards";

const COUNT = new Intl.NumberFormat("en", { notation: "compact", maximumFractionDigits: 1 });

/** The views, then one tap to any community. The ones you joined come first. */
export function Rail({ board, team, view }: { board?: string; team?: string; view?: "building" }) {
  const all = useCommunities();
  const joined = all.filter((c) => c.joined).map((c) => c.name);
  const official = usePathname() === "/community/organisations";
  const here = (on: boolean) => (on ? "page" : undefined);
  const link = ({ name, title }: { name: string; title: string }) => {
    const members = all.find((c) => c.name === name)?.members;
    return (
      <li key={name}>
        <Link href={`/community?board=${name}`} scroll={false} title={title} aria-current={here(board === name)}>
          <CommunityIcon name={name} /> {shortName(name)}
          {!!members && <small aria-label={`${members} ${members === 1 ? "member" : "members"}`}>{COUNT.format(members)}</small>}
        </Link>
      </li>
    );
  };
  const mine = FORUM_BOARDS.filter((b) => joined.includes(b.name));
  return (
    <nav className="rail" aria-label="Community">
      <ul>
        <li>
          <Link href="/community" scroll={false} aria-current={here(!board && !team && !view && !official)}>
            <Home aria-hidden="true" /> All posts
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
        <li>
          <span className="rail-locked">
            <Lock aria-hidden="true" /> Competing
            <small>
              <Clock aria-hidden="true" /> <span className="sr-only">Opens in </span>2027
            </small>
          </span>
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
