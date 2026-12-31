"use client";

import { useEffect, useRef, useState, type ReactNode } from "react";
import Link from "next/link";
import { useSearchParams } from "next/navigation";
import { ArrowLeft, PenLine } from "lucide-react";
import { Button, buttonVariants } from "@/components/ui/button";
import { CommunitySide, InBetween } from "@/components/community/community-side";
import { FollowButton } from "@/components/community/follow-button";
import { Rail } from "@/components/community/rail";
import { Say } from "@/components/community/say";
import { Stream } from "@/components/community/stream";
import { StreamItem } from "@/components/community/stream-item";
import { useActivityTracker } from "@/hooks/use-activity-tracker";
import { useAbout, useConversation } from "@/hooks/use-forum";
import { findSubject } from "@/lib/forum/about";
import { FORUM_BOARDS } from "@/lib/forum-boards";
import { findStory, type Story } from "@/lib/stories";

/** The whole community on one page. Topics, teams, single posts and news all open in the middle column. */
export function Community() {
  const ask = useSearchParams();
  const about = ask.get("about");
  const team = findStory(ask.get("team") ?? "");
  const board = team ? undefined : ask.get("board") ?? undefined;
  const title = team?.by ?? FORUM_BOARDS.find((b) => b.name === board)?.title ?? board;
  if (about) return <Subject about={about} />;
  return (
    <Frame board={board} team={team?.id}>
      {team ? <TeamHead team={team} /> : <h1 className={board ? "talk-title" : "sr-only"}>{title ?? "Community"}</h1>}
      <Write pick={team ? `org:${team.id}` : board ?? "gen"} placeholder={title && title !== "General" ? `Say something about ${title}` : "What are you working on?"} />
      <Stream board={board} team={team?.id} between={<InBetween />} />
    </Frame>
  );
}

/** One conversation, at its own address. */
export function OneThread({ id }: { id: string }) {
  const { data, isLoading } = useConversation(id);
  return (
    <Alone missing={!isLoading && !data} board={data?.thread.board.name}>
      {data && <StreamItem key={id} item={data.thread} posts={data.posts} open />}
    </Alone>
  );
}

/** The conversation about a team, for pages that are not Community. */
export function TeamTalk({ team }: { team: Story }) {
  return (
    <section className="talk talk-here">
      <h2>News, and what people say</h2>
      <Say place={{ pick: `org:${team.id}` }} placeholder={`Say something about ${team.by}`} />
      <Stream team={team.id} />
    </section>
  );
}

function Subject({ about }: { about: string }) {
  const { data, isLoading } = useAbout(about);
  return <Alone missing={!isLoading && !data} board={findSubject(about)?.board}>{data && <StreamItem key={about} item={data.item} posts={data.posts} open />}</Alone>;
}

function Alone({ children, missing, board }: { children: ReactNode; missing: boolean; board?: string }) {
  return (
    <Frame board={board}>
      <Link href={board ? `/community?board=${board}` : "/community"} className="talk-back">
        <ArrowLeft aria-hidden="true" /> {FORUM_BOARDS.find((b) => b.name === board)?.title ?? "Community"}
      </Link>
      {missing ? <p className="home-empty">This conversation is not here, or it is not open to you.</p> : children || <div className="home-waiting" aria-label="Loading"><span className="!h-64" /></div>}
    </Frame>
  );
}

/** Topics and teams on the left, the vote and the next trip on the right. */
export function Frame({ children, board, team }: { children: ReactNode; board?: string; team?: string }) {
  useActivityTracker();
  return (
    <div className="community">
      <Rail board={board} team={team} />
      <div className="talk">{children}</div>
      <CommunitySide />
    </div>
  );
}

function TeamHead({ team }: { team: Story }) {
  return (
    <header className="team-head">
      <div>
        <h1 className="talk-title">{team.by}</h1>
        <p>{team.dek}</p>
        <Link href={`/organisations/${team.id}`} className={buttonVariants({ variant: "link" })}>
          See their plans and landscape
        </Link>
      </div>
      <FollowButton id={team.id} name={team.by} />
    </header>
  );
}

/** The composer, and a button back to it once it has scrolled away. */
function Write({ pick, placeholder }: { pick: string; placeholder: string }) {
  const box = useRef<HTMLTextAreaElement>(null);
  const place = useRef<HTMLDivElement>(null);
  const [away, setAway] = useState(false);
  useEffect(() => {
    if (!place.current) return;
    const watch = new IntersectionObserver(([e]) => setAway(!e.isIntersecting && e.boundingClientRect.top < 0));
    watch.observe(place.current);
    return () => watch.disconnect();
  }, []);
  return (
    <div className="talk-write" ref={place}>
      <Say ref={box} place={{ pick }} placeholder={placeholder} />
      {away && (
        <Button
          type="button"
          className="write-again"
          onClick={() => {
            place.current?.scrollIntoView({ behavior: "smooth", block: "center" });
            box.current?.focus({ preventScroll: true });
          }}
        >
          <PenLine aria-hidden="true" /> Write
        </Button>
      )}
    </div>
  );
}
