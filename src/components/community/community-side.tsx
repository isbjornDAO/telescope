"use client";

import type { ReactNode } from "react";
import Image from "next/image";
import Link from "next/link";
import { HouseRules, shortName, useOps, WhoLooksAfter } from "@/components/community/communities";
import { Pulse } from "@/components/community/pulse";
import { SideCalendar } from "@/components/community/side-calendar";
import { OrgTick } from "@/components/organisation/confirmed";
import { TeamMark } from "@/components/mark";
import { StoryPhoto } from "@/components/stories/story-photo";
import { RetroPixelAvatar } from "@/components/retro-pixel-avatar";
import { usePublicTeams, useTalkPerTeam } from "@/hooks/use-forum";
import type { TeamTalk } from "@/lib/forum/busy";
import { satThumb } from "@/lib/sightings";
import { STORIES, storyBoard, type Story } from "@/lib/stories";

const FEW = 3;

/** Beside the timeline, only things to know: the days ahead, how the climate is doing, the top stories and who helps out here. */
export function CommunitySide({ board }: { board?: string }) {
  const talk = useTalkPerTeam();
  return (
    <aside className="community-side" aria-label="Today">
      {board && <WhoLooksAfter board={board} />}
      <SideCalendar />
      <Pulse />
      <TopStories talk={talk} board={board} />
      <Results board={board} />
      {!board && <Ops />}
      <HouseRules />
      <nav aria-label="More">
        <Link href="/stories">Stories</Link>
        <Link href="/projects">Projects</Link>
        <Link href="/community?view=events">Events</Link>
        <Link href="/shop">Shop</Link>
        <Link href="/community/vote">Vote</Link>
      </nav>
    </aside>
  );
}

/** What people talk about most. The rest is one story from each topic, in the order of the magazine. */
function topStories(talk: Record<string, TeamTalk> = {}, board?: string) {
  const heat = (id: string) => (talk[id]?.said ?? 0) * 2 + (talk[id]?.reacted ?? 0);
  const ranked = STORIES.filter((s) => !board || storyBoard(s) === board).sort((a, b) => heat(b.id) - heat(a.id));
  const first = ranked.filter((s, i) => heat(s.id) > 0 || ranked.findIndex((r) => r.cat === s.cat) === i);
  return (board ? ranked : first).slice(0, FEW);
}

/** The first one is a picture you can't miss. */
function TopStories({ talk, board }: { talk?: Record<string, TeamTalk>; board?: string }) {
  const [top, ...rest] = topStories(talk, board);
  if (!top) return null;
  const about = (s: Story) => `/community?about=story:${s.id}`;
  return (
    <section>
      <h2>Top stories</h2>
      <Link href={about(top)} className="side-top">
        <StoryPhoto story={top} sizes="320px" />
        <span>
          <b>{top.head}</b>
          <small>{top.by}</small>
        </span>
      </Link>
      <ul className="side-stories">
        {rest.map((s) => (
          <li key={s.id}>
            <Link href={about(s)}>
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

/** Stories whose number is something that got better or can now be seen. The number and its source are the story's own. */
const RESULTS = ["rfcx", "ocf", "coral", "trace", "openaq", "restor"];

/** What organisations have done for the planet, in their own numbers. */
function Results({ board }: { board?: string }) {
  const publicTeams = usePublicTeams();
  const rows = RESULTS.filter((id) => publicTeams.includes(id)).flatMap((id) => STORIES.filter((s) => s.id === id && (!board || storyBoard(s) === board))).slice(0, FEW);
  if (!rows.length) return null;
  return (
    <section>
      <h2>Results for the planet</h2>
      <ul className="side-people">
        {rows.map((s) => (
          <Who key={s.id} href={`/organisations/${s.id}`} face={<TeamMark team={s} />} name={s.num} line={s.unit}>
            <small>{s.by} <OrgTick id={s.id} /></small>
          </Who>
        ))}
      </ul>
      <Link href="/community/organisations?show=all" className="side-more">All organisations</Link>
    </section>
  );
}

/** The people who look after the place, once each. Nothing until there is one. */
function Ops() {
  const { people, example } = useOps();
  if (!people.length) return null;
  return (
    <section>
      <h2>Community ops{example && <small>Example</small>}</h2>
      <ul className="side-people">
        {people.map((p) => (
          <Who
            key={p.address}
            href={example ? undefined : `/profile/${p.address}`}
            face={<span className="ringed" data-ring={p.ring}><RetroPixelAvatar face avatarUrl={p.avatar} seed={p.address} size={40} alt="" /></span>}
            name={p.name}
            line={[p.role ?? "Mod", ...p.boards.map(shortName)].join(", ")}
          />
        ))}
      </ul>
    </section>
  );
}

function Who({ href, face, name, line, children }: { /** Nowhere to go for somebody made up. */ href?: string; face: ReactNode; name: string; line: string; children?: ReactNode }) {
  const inside = (
    <>
      {face}
      <span>
        <b>{name}</b>
        <small>{line}</small>
        {children}
      </span>
    </>
  );
  return <li>{href ? <Link href={href}>{inside}</Link> : <div>{inside}</div>}</li>;
}
