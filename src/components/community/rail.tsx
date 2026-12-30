"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { Bird, Building2, Coffee, Cpu, HandHelping, Landmark, MessagesSquare, Palette, Sparkles, Sun, Trees, Waves, Wind, type LucideIcon } from "lucide-react";
import { FORUM_BOARDS } from "@/lib/forum-boards";
import { useFollowing } from "@/lib/follow";
import { satThumb } from "@/lib/sightings";
import { STORIES } from "@/lib/stories";
import type { Filter } from "@/hooks/use-forum";

const ICONS: Record<string, LucideIcon> = {
  gen: MessagesSquare,
  energy: Sun,
  oceans: Waves,
  forests: Trees,
  air: Wind,
  wildlife: Bird,
  tech: Cpu,
  gov: Landmark,
  avax_art: Palette,
  bridge: HandHelping,
  b: Coffee,
};
const TEAMS = 6;

/** One tap to any topic or team. Teams you follow come first. */
export function Rail({ board, team }: Filter) {
  const { following } = useFollowing();
  const onTeams = usePathname() === "/community/organisations";
  const teams = [...STORIES].sort((a, b) => Number(following.includes(b.id)) - Number(following.includes(a.id)));
  const shown = teams.slice(0, Math.max(TEAMS, following.length));
  return (
    <nav className="rail" aria-label="Topics and teams">
      <ul>
        <li>
          <Link href="/community" scroll={false} aria-current={!board && !team && !onTeams ? "page" : undefined}>
            <Sparkles aria-hidden="true" /> Everything
          </Link>
        </li>
        {FORUM_BOARDS.map(({ name, title }) => {
          const Icon = ICONS[name] ?? MessagesSquare;
          return (
            <li key={name}>
              <Link href={`/community?board=${name}`} scroll={false} aria-current={board === name ? "page" : undefined}>
                <Icon aria-hidden="true" /> {title}
              </Link>
            </li>
          );
        })}
      </ul>
      <ul className="rail-teams">
        {shown.map(({ id, by }) => (
          <li key={id}>
            <Link href={`/community?team=${id}`} scroll={false} aria-current={team === id ? "page" : undefined}>
              {/* eslint-disable-next-line @next/next/no-img-element */}
              <img src={satThumb(id)} alt="" width={26} height={26} loading="lazy" /> {by}
            </Link>
          </li>
        ))}
        <li>
          <Link href="/community/organisations" aria-current={onTeams ? "page" : undefined}>
            <Building2 aria-hidden="true" /> All organisations
          </Link>
        </li>
      </ul>
    </nav>
  );
}
