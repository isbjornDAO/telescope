"use client";

import { useEffect, useRef, useState, type ReactNode } from "react";
import Link from "next/link";
import { useSearchParams } from "next/navigation";
import { ArrowLeft, PenLine } from "lucide-react";
import { Button, buttonVariants } from "@/components/ui/button";
import { Events } from "@/components/community/events";
import { CommunitySide } from "@/components/community/community-side";
import { FollowButton } from "@/components/community/follow-button";
import { Rail } from "@/components/community/rail";
import { PulseFold } from "@/components/community/pulse";
import { Recommended } from "@/components/community/recommended";
import { Say } from "@/components/community/say";
import { Stream } from "@/components/community/stream";
import { StreamItem } from "@/components/community/stream-item";
import { CommunityHead, shortName, useCommunities, useOffered } from "@/components/community/communities";
import { useActivityTracker } from "@/hooks/use-activity-tracker";
import { useAbout, useConversation, usePublicTeams } from "@/hooks/use-forum";
import { useFollowing } from "@/lib/follow";
import { findSubject } from "@/lib/forum/about";
import type { PostKind } from "@/lib/forum/types";
import { FORUM_BOARDS, RETIRED } from "@/lib/forum-boards";
import { findStory, storyBoard, type Story } from "@/lib/stories";
import { glide } from "@/lib/utils";

/** One timeline: what people post and what organisations publish. The address picks a part of it. */
export function Community() {
  const ask = useSearchParams();
  const about = ask.get("about");
  const team = findStory(ask.get("team") ?? "");
  const board = team ? undefined : ask.get("board") ?? undefined;
  const title = team?.by ?? FORUM_BOARDS.find((b) => b.name === board)?.title ?? board;
  // `feed` is how older links ask for the same things.
  const feed = ask.get("feed");
  const building = ask.get("view") === "building" || feed === "build";
  const view = building ? "building" : undefined;
  const kind = feed === "compete" ? feed : undefined;
  const publicTeams = usePublicTeams();
  // A name nobody offers: an old blockchain board keeps its posts and takes no new ones, anything else is not here.
  const gone = useOffered(board) === false;
  if (about) return <Subject about={about} />;
  if (ask.get("view") === "events") return <Frame view="events"><Events /></Frame>;
  if (gone && !RETIRED.has(board!)) return <Alone missing="This category is not here.">{null}</Alone>;
  if (team && !publicTeams.includes(team.id)) return <Alone missing board={storyBoard(team)}>{null}</Alone>;
  if (team)
    return (
      <Frame team={team.id}>
        <TeamHead team={team} />
        <Write pick={`org:${team.id}`} placeholder={`Say something about ${team.by}`} />
        <Stream team={team.id} />
      </Frame>
    );
  if (!board && !view && !kind) return <Everything feed={feed === "following" || feed === "new" ? feed : "top"} />;
  return (
    <Frame board={board} view={view}>
      {board ? <CommunityHead board={board} /> : <h1 className="sr-only">{building ? "Building" : "Community"}</h1>}
      {!gone && <Write pick={board ?? ""} placeholder={building ? "Show what you are building" : board && title !== "General" ? `Say something about ${title}` : "What are you working on?"} starts={building ? "build" : null} />}
      <Recommended board={board} />
      <Stream key={`${view}${board}`} board={board} view={view} kind={kind} empty={<p className="stream-note">{gone ? "This category is closed." : building ? "Nobody has shown a project yet. Yours can be the first." : "Quiet here. Be the first to post."}</p>} />
    </Frame>
  );
}

const FEEDS = [
  ["top", "Top"],
  ["new", "New"],
  ["following", "Following"],
] as const;

/** All posts in one timeline: the liveliest first, the newest first, or only what you follow. */
function Everything({ feed }: { feed: (typeof FEEDS)[number][0] }) {
  const { following: teams, people } = useFollowing();
  const boards = useCommunities().flatMap((c) => (c.joined ? c.name : []));
  const nobody = feed === "following" && !teams.length && !people.length && !boards.length;
  const quiet = <p className="stream-note">Quiet here. Be the first to post.</p>;
  return (
    <Frame>
      <h1 className="sr-only">Community</h1>
      <Write pick="" placeholder="What are you working on?" />
      <PulseFold />
      <nav className="page-tabs talk-tabs" aria-label="Posts">
        {FEEDS.map(([id, label]) => (
          <Link key={id} href={id === "top" ? "/community" : `/community?feed=${id}`} scroll={false} aria-current={feed === id ? "page" : undefined}>{label}</Link>
        ))}
      </nav>
      {nobody && <p className="stream-note">You follow nobody yet, so here is everything. Tap Follow on a person, a team or a category.</p>}
      {feed !== "new" && <Recommended />}
      {feed === "following" && !nobody ? (
        <Stream key="following" teams={teams} people={people} boards={boards} empty={<p className="stream-note">Nothing new from who you follow.</p>} />
      ) : (
        <Stream key={feed === "new" ? "new" : "top"} top={feed !== "new"} empty={quiet} />
      )}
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

function Alone({ children, missing, board }: { children: ReactNode; /** True, or the words to say instead. */ missing: boolean | string; board?: string }) {
  return (
    <Frame board={board}>
      <Link href={board ? `/community?board=${board}` : "/community"} className="talk-back">
        <ArrowLeft aria-hidden="true" /> {board ? shortName(board) : "Community"}
      </Link>
      {missing ? <p className="home-empty">{missing === true ? "This conversation is not here, or it is not open to you." : missing}</p> : children || <div className="home-waiting" aria-label="Loading"><span className="!h-64" /></div>}
    </Frame>
  );
}

/** Where to look on the left, the timeline, and what to know on the right. */
export function Frame({ children, board, team, view }: { children: ReactNode; board?: string; team?: string; view?: "building" | "events" }) {
  useActivityTracker();
  return (
    <div className="community">
      <Rail board={board} team={team} view={view} />
      <div className="talk timeline">{children}</div>
      <CommunitySide board={board} />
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
function Write({ pick, placeholder, starts = null }: { pick: string; placeholder: string; /** The kind of post this tab is for. */ starts?: PostKind | null }) {
  const [kind, setKind] = useState(starts);
  useEffect(() => setKind(starts), [starts]);
  const box = useRef<HTMLTextAreaElement>(null);
  const place = useRef<HTMLDivElement>(null);
  const [away, setAway] = useState(false);
  const [ended, setEnded] = useState(false);
  useEffect(() => {
    if (!place.current) return;
    const end = document.querySelector("footer");
    const watch = new IntersectionObserver((seen) => seen.forEach((e) => (e.target === end ? setEnded(e.isIntersecting) : setAway(!e.isIntersecting && e.boundingClientRect.top < 0))));
    watch.observe(place.current);
    if (end) watch.observe(end);
    return () => watch.disconnect();
  }, []);
  return (
    <div className="talk-write" ref={place}>
      <Say ref={box} place={{ pick }} placeholder={placeholder} kind={kind} onKind={setKind} />
      {away && !ended && (
        <Button
          type="button"
          className="write-again"
          onClick={() => {
            place.current?.scrollIntoView({ behavior: glide(), block: "center" });
            box.current?.focus({ preventScroll: true });
          }}
        >
          <PenLine aria-hidden="true" /> Write
        </Button>
      )}
    </div>
  );
}
