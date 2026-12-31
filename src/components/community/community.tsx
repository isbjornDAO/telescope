"use client";

import { useEffect, useRef, useState, type ReactNode } from "react";
import Link from "next/link";
import { useSearchParams } from "next/navigation";
import { ArrowLeft, BadgeCheck, PenLine } from "lucide-react";
import { Button, buttonVariants } from "@/components/ui/button";
import { CommunitySide, InBetween } from "@/components/community/community-side";
import { FollowButton } from "@/components/community/follow-button";
import { Rail } from "@/components/community/rail";
import { Say } from "@/components/community/say";
import { Stream } from "@/components/community/stream";
import { StreamItem } from "@/components/community/stream-item";
import { FeedTabs } from "@/components/feed-tabs";
import { CommunityHead } from "@/components/community/communities";
import { useActivityTracker } from "@/hooks/use-activity-tracker";
import { useAbout, useConversation, useExperts } from "@/hooks/use-forum";
import { findSubject } from "@/lib/forum/about";
import type { PostKind } from "@/lib/forum/types";
import { FORUM_BOARDS } from "@/lib/forum-boards";
import { findStory, type Story } from "@/lib/stories";

type Feed = "new" | "busy" | PostKind;
const TABS: { id: Feed; label: string }[] = [
  { id: "new", label: "New" },
  { id: "busy", label: "Trending" },
  { id: "build", label: "Projects" },
  { id: "compete", label: "Competing" },
];

/** People talking. What the teams publish lives in Stories, and shows here once somebody has something to say about it. */
export function Community() {
  const ask = useSearchParams();
  const about = ask.get("about");
  const team = findStory(ask.get("team") ?? "");
  const board = team ? undefined : ask.get("board") ?? undefined;
  const title = team?.by ?? FORUM_BOARDS.find((b) => b.name === board)?.title ?? board;
  const feed = TABS.find((t) => t.id === ask.get("feed"))?.id ?? "new";
  if (about) return <Subject about={about} />;
  if (team)
    return (
      <Frame team={team.id}>
        <TeamHead team={team} />
        <Write pick={`org:${team.id}`} placeholder={`Say something about ${team.by}`} />
        <Stream team={team.id} between={<InBetween />} />
      </Frame>
    );
  const show = (next: Feed) => {
    const url = new URL(window.location.href);
    if (next === "new") url.searchParams.delete("feed");
    else url.searchParams.set("feed", next);
    window.history.replaceState(null, "", url);
  };
  return (
    <Frame board={board}>
      {board ? <CommunityHead board={board} /> : <h1 className="sr-only">Community</h1>}
      <Write pick={board ?? "gen"} placeholder={board && title !== "General" ? `Say something about ${title}` : "What are you working on?"} starts={feed === "build" || feed === "compete" ? feed : null} />
      <Experts board={board} />
      <FeedTabs label="Which posts" tabs={TABS} value={feed} onChange={show} />
      <Stream
        key={feed}
        board={board}
        place="people"
        busy={feed === "busy"}
        kind={feed === "build" || feed === "compete" ? feed : undefined}
        between={<InBetween board={board} />}
        empty={<Quiet feed={feed} board={board} />}
      />
    </Frame>
  );
}

const QUIET: Record<Feed, string> = {
  new: "Be the first to post",
  busy: "Nothing is trending yet",
  build: "Show what you are building",
  compete: "Say how your competition is going",
};

/** Before anybody has posted: a reason to, and the news to talk about. */
function Quiet({ feed, board }: { feed: Feed; board?: string }) {
  return (
    <>
      <section className="quiet">
        <h2>{QUIET[feed]}</h2>
        <p>A photo, a video link or a question.</p>
      </section>
      <InBetween board={board} />
    </>
  );
}

/** What verified people started. Nothing at all until there is one. */
function Experts({ board }: { board?: string }) {
  const posts = useExperts(board).slice(0, 6);
  if (!posts.length) return null;
  return (
    <section className="experts" aria-labelledby="experts">
      <h2 id="experts">Verified</h2>
      <ul>
        {posts.map(({ id, first, posts: said }) => (
          <li key={id}>
            <Link href={`/forum/thread/${id}`}>
              <span className="said-verified">
                <BadgeCheck aria-hidden="true" /> {first.author.verified?.name}
              </span>
              <b>{first.author.name}</b>
              {first.author.verified?.role && <small>{first.author.verified.role}</small>}
              <p>{first.comment}</p>
              <small>{said > 1 ? `${said - 1} ${said === 2 ? "reply" : "replies"}` : "Ask them something"}</small>
            </Link>
          </li>
        ))}
      </ul>
    </section>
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
  useEffect(() => {
    if (!place.current) return;
    const watch = new IntersectionObserver(([e]) => setAway(!e.isIntersecting && e.boundingClientRect.top < 0));
    watch.observe(place.current);
    return () => watch.disconnect();
  }, []);
  return (
    <div className="talk-write" ref={place}>
      <Say ref={box} place={{ pick }} placeholder={placeholder} kind={kind} onKind={setKind} />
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
