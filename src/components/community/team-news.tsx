"use client";

import Link from "next/link";
import { useFollowing } from "@/lib/follow";
import { shortDate, type NewsWithTeam } from "@/lib/organisations";

/** News from the teams. The ones you follow come first. */
export function TeamNewsList({ news, max }: { news: NewsWithTeam[]; max: number }) {
  const { following } = useFollowing();
  const mine = news.filter((n) => following.includes(n.story.id));
  const rest = news.filter((n) => !following.includes(n.story.id));
  return (
    <ul className="team-news">
      {[...mine, ...rest].slice(0, max).map((n) => (
        <li key={n.url}>
          <a href={n.url} target="_blank" rel="noopener noreferrer">
            {n.title}
          </a>
          <span>
            <Link href={`/organisations/${n.story.id}`}>{n.story.by}</Link>, {shortDate(n.date)}
            {following.includes(n.story.id) && <b>Following</b>}
          </span>
        </li>
      ))}
    </ul>
  );
}
