"use client";

import { useEffect, useState } from "react";
import Image from "next/image";
import Link from "next/link";
import { CommunityAbout, shortName, useCommunities } from "@/components/community/communities";
import { OrgTick } from "@/components/organisation/confirmed";
import { TeamMark } from "@/components/mark";
import { RetroPixelAvatar } from "@/components/retro-pixel-avatar";
import { usePublicTeams, useTalkPerTeam } from "@/hooks/use-forum";
import type { TeamTalk } from "@/lib/forum/busy";
import type { Person } from "@/lib/forum/communities";
import { satThumb } from "@/lib/sightings";
import { STORIES, storyBoard } from "@/lib/stories";
import { trendingStories } from "@/lib/trending";

const FEW = 4;

/** Beside the timeline, only things to know: the day, the top stories, who is active and who looks after the place. */
export function CommunitySide({ board }: { board?: string }) {
  const talk = useTalkPerTeam();
  return (
    <aside className="community-side" aria-label="Today">
      <Today />
      {board && <CommunityAbout board={board} />}
      <TopStories talk={talk} board={board} />
      <Active talk={talk} />
      {!board && <Mods />}
      <nav aria-label="More">
        <Link href="/stories">Stories</Link>
        <Link href="/projects">Projects</Link>
        <Link href="/calendar">Calendar</Link>
        <Link href="/shop">Shop</Link>
        <Link href="/community/vote">Vote</Link>
      </nav>
    </aside>
  );
}

/** Known only in the visitor's own time zone, so it is filled in there. */
function Today() {
  const [now, setNow] = useState<Date>();
  useEffect(() => setNow(new Date()), []);
  return (
    <p className="side-day">
      <b>{now?.toLocaleDateString("en-GB", { weekday: "long" }) ?? "\u00a0"}</b>
      <span>{now?.toLocaleDateString("en-GB", { day: "numeric", month: "long", year: "numeric" }) ?? "\u00a0"}</span>
    </p>
  );
}

/** What people talk about most. The rest is one story from each topic, in the order of the magazine. */
function topStories(talk: Record<string, TeamTalk> = {}, board?: string) {
  const heat = (id: string) => (talk[id]?.said ?? 0) * 2 + (talk[id]?.reacted ?? 0);
  const ranked = STORIES.filter((s) => !board || storyBoard(s) === board).sort((a, b) => heat(b.id) - heat(a.id));
  const first = ranked.filter((s, i) => heat(s.id) > 0 || ranked.findIndex((r) => r.cat === s.cat) === i);
  return (board ? ranked : first).slice(0, FEW);
}

function TopStories({ talk, board }: { talk?: Record<string, TeamTalk>; board?: string }) {
  const stories = topStories(talk, board);
  if (!stories.length) return null;
  return (
    <section>
      <h2>Top stories</h2>
      <ul className="side-stories">
        {stories.map((s) => (
          <li key={s.id}>
            <Link href={`/community?about=story:${s.id}`}>
              <span>
                <b>{s.head}</b>
                <small>{s.by}</small>
              </span>
              <Image src={satThumb(s.id)} alt="" width={56} height={56} unoptimized />
            </Link>
          </li>
        ))}
      </ul>
    </section>
  );
}

/** Ranked by what was said and reacted here. Before anybody has, it says so: these have news, not activity. */
function Active({ talk = {} }: { talk?: Record<string, TeamTalk> }) {
  const publicTeams = usePublicTeams();
  const teams = STORIES.filter((s) => publicTeams.includes(s.id));
  const busy = teams.filter((s) => talk[s.id]);
  const rows = trendingStories(busy.length ? busy : teams, talk).slice(0, FEW);
  if (!rows.length) return null;
  return (
    <section>
      <h2>{busy.length ? "Most active organisations" : "Organisations with news"}</h2>
      <ul className="side-people">
        {rows.map(({ story, why }) => (
          <li key={story.id}>
            <Link href={`/organisations/${story.id}`}>
              <TeamMark team={story} />
              <span>
                <b>{story.by} <OrgTick id={story.id} /></b>
                <small>{why}</small>
              </span>
            </Link>
          </li>
        ))}
      </ul>
      <Link href="/community/organisations?show=all" className="side-more">All organisations</Link>
    </section>
  );
}

/** The people who look after the communities, once each. Nothing until there is one. */
function Mods() {
  const runs = new Map<string, { person: Person; boards: string[] }>();
  for (const { name, mods } of useCommunities())
    for (const person of mods) runs.set(person.address, { person, boards: [...(runs.get(person.address)?.boards ?? []), name] });
  if (!runs.size) return null;
  return (
    <section>
      <h2>The team</h2>
      <ul className="side-people">
        {Array.from(runs.values(), ({ person, boards }) => (
          <li key={person.address}>
            <Link href={`/profile/${person.address}`}>
              <RetroPixelAvatar face avatarUrl={person.avatar} seed={person.address} size={36} alt="" />
              <span>
                <b>{person.name}</b>
                <small>Mod, {boards.map(shortName).join(", ")}</small>
              </span>
            </Link>
          </li>
        ))}
      </ul>
    </section>
  );
}
