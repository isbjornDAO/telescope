"use client";

import { Fragment, useEffect, useRef, useState, type ReactNode } from "react";
import Link from "next/link";
import { ArrowUpRight, BadgeCheck, CalendarDays, CornerDownRight, Hammer, Lock, MessageCircle, Pin, Share2, Trophy } from "lucide-react";
import { Button } from "@/components/ui/button";
import { TeamMark } from "@/components/mark";
import { PostMedia } from "@/components/forum/post-media";
import { Player } from "@/components/player";
import { RetroPixelAvatar } from "@/components/retro-pixel-avatar";
import { Reactions } from "@/components/community/emoji";
import { PostMenu } from "@/components/community/post-menu";
import { Say } from "@/components/community/say";
import { Words } from "@/components/community/words";
import { useAbout, useConversation } from "@/hooks/use-forum";
import { toast } from "@/hooks/use-toast";
import { ago } from "@/lib/ago";
import { isShared, subjectOfItem, type Subject } from "@/lib/forum/about";
import type { Author } from "@/lib/forum/authors";
import type { PostKind, PostView, StreamItem as Item, ThreadView, WithheldView } from "@/lib/forum/types";
import { until, videoIn } from "@/lib/live";
import { shortDate, teamOf } from "@/lib/organisations";

type AnyPost = PostView | WithheldView;

/** One thing in the stream: something a person said, or something a team did. Both work the same way. */
export function StreamItem({ item, posts, open: startOpen = false }: { item: Item; /** The whole conversation, when the page already has it. */ posts?: AnyPost[]; open?: boolean }) {
  const [open, setOpen] = useState(startOpen);
  const [answer, setAnswer] = useState(startOpen);
  const box = useRef<HTMLTextAreaElement>(null);
  useEffect(() => {
    if (answer && !startOpen) box.current?.focus();
  }, [answer, startOpen]);

  const thread = item.type === "thread" ? item : null;
  const subject = subjectOfItem(item);
  const team = subject && isShared(subject) ? subject : null;
  const first = thread?.first ?? null;
  // Under a team's news every post is an answer. Under a person's post, the first one is the post itself.
  const answers = (thread?.posts ?? 0) - (team ? 0 : 1);
  const preview = [...(team && first ? [first] : []), ...(thread?.latest ?? [])].slice(-2);
  const link = team ? `/community?about=${encodeURIComponent(team.key)}` : `/forum/thread/${thread?.id}`;
  const show = () => {
    setOpen(true);
    setAnswer(true);
    if (answer) box.current?.focus();
  };

  return (
    <article className="said" data-from={team ? "team" : first?.author.verified ? "expert" : undefined}>
      {team ? <TeamPost subject={team} /> : thread && <PersonPost thread={thread} about={subject} />}
      <div className="said-actions">
        {(team || first) && <Reactions target={team ? team.key : first!.id} from={team ? item.reactions : first!.reactions} />}
        <Button type="button" variant="quiet" className="said-reply" onClick={show} aria-label={answers> 0 ? `${answers} ${answers === 1 ? "reply" : "replies"}. Write one` : undefined}>
          <MessageCircle aria-hidden="true" />
          {answers > 0 ? <>{answers}<span>{answers === 1 ? "reply" : "replies"}</span></> : team ? "Talk about it" : "Reply"}
        </Button>
        <Button type="button" variant="quiet" aria-label="Share" title="Share" onClick={() => share(link)}>
          <Share2 aria-hidden="true" />
        </Button>
      </div>
      {open && (thread || posts) ? (
        <Answers threadId={thread?.id} posts={posts} skip={team ? undefined : first?.id} />
      ) : (
        preview.length > 0 && (
          <div className="answers">
            {answers > preview.length && (
              <button type="button" className="answers-all" onClick={() => setOpen(true)}>
                See all {answers} replies
              </button>
            )}
            {preview.map((p) => (
              <Answer key={p.id} post={p} threadId={thread?.id} />
            ))}
          </div>
        )
      )}
      {answer && (
        <Say
          ref={box}
          place={thread ? { thread: thread.id } : { about: team!.key }}
          placeholder={team ? "What do you think?" : "Write a reply"}
          button="Reply"
          onSaid={() => setOpen(true)}
        />
      )}
    </article>
  );
}

const NONE: never[] = [];

async function share(path: string) {
  const url = new URL(path, location.origin).href;
  try {
    if (navigator.share) await navigator.share({ url });
    else {
      await navigator.clipboard.writeText(url);
      toast({ title: "Link copied" });
    }
  } catch {
    // Closing the share sheet lands here. Nothing went wrong.
  }
}

function PersonPost({ thread, about }: { thread: ThreadView; about?: Subject }) {
  const { first, board, subject } = thread;
  if (!first) return <p className="answer-closed">The first post here was taken down or deleted.</p>;
  return (
    <div className="said-person">
      <Face author={first.author} seed={first.seed} size={46} />
      <div>
        <By author={first.author} label={thread.audienceLabel}>
          {about ? <Link href={`/community?team=${about.team.id}`}>{about.team.by}</Link> : <Link href={`/community?board=${board.name}`}>{board.title}</Link>}
          <Link href={`/forum/thread/${thread.id}`}>{ago(first.createdAt)}</Link>
        </By>
        {thread.pinned && <p className="said-pinned"><Pin aria-hidden="true" /> Pinned</p>}
        {thread.kind && <Kind kind={thread.kind} />}
        {subject && <h2>{subject}</h2>}
        <Body post={first} />
        {thread.event && (
          <Link href={`/calendar?event=${thread.event.id}`} className="said-event">
            <CalendarDays aria-hidden="true" />
            <span>
              <b>{thread.event.title}</b> {when(thread.event.startsAt, thread.event.endsAt)}
            </span>
          </Link>
        )}
      </div>
      <PostMenu postId={first.id} mine={first.mine} thread={{ id: thread.id, pinned: thread.pinned, board: board.name }} />
    </div>
  );
}

function TeamPost({ subject }: { subject: Subject }) {
  const { team, kind, title, line, url, date, by } = subject;
  const visit = kind === "trip" ? teamOf(team.id).visit : undefined;
  return (
    <div className="said-team" data-kind={kind}>
      <Link href={`/organisations/${team.id}`} className="team-mark" tabIndex={-1} aria-hidden="true">
        <TeamMark team={team} />
      </Link>
      <div>
        <p className="said-by">
          <Link href={`/organisations/${team.id}`}>
            <b>{visit?.host ?? team.by}</b>
          </Link>
          <span>{visit ? `${shortDate(visit.from)} to ${shortDate(visit.to)}` : kind === "news" ? shortDate(date) : "Story"}</span>
        </p>
        <h2>{title}</h2>
        {line && <p>{line}</p>}
        {visit && <p>{visit.price}.</p>}
        {kind === "story" ? (
          <Link href={`/stories/${team.id}`} className="said-source">
            Read the story
          </Link>
        ) : (
          <a href={url} target="_blank" rel="noopener noreferrer" className="said-source">
            {visit ? "Book with them" : `Source: ${by ?? team.by}`} <ArrowUpRight aria-hidden="true" />
          </a>
        )}
      </div>
    </div>
  );
}

/** The conversation about one story, on the story's own page. */
export function Talk({ about }: { about: string }) {
  const { data } = useAbout(about);
  return (
    <section className="talk-here">
      <h2>What do you think?</h2>
      <div className="said-actions">
        <Reactions target={about} from={data?.item.reactions ?? NONE} />
      </div>
      <Answers threadId={data?.item.type === "thread" ? data.item.id : undefined} posts={data?.posts ?? NONE} />
      <Say place={{ about }} placeholder="Say something about this story" />
    </section>
  );
}

const KINDS = { build: { label: "Building", Icon: Hammer }, compete: { label: "Competing", Icon: Trophy } };

function Kind({ kind }: { kind: PostKind }) {
  const { label, Icon } = KINDS[kind];
  return (
    <p className="said-kind" data-kind={kind}>
      <Icon aria-hidden="true" /> {label}
    </p>
  );
}

const when = (starts: string, ends: string, now = Date.now()) =>
  now < Date.parse(starts) ? `starts in ${until(starts, now)}` : now < Date.parse(ends) ? "is on now" : "has ended. Watch it back";

/** Everything said, in order. An answer to an answer sits under it. */
function Answers({ threadId, posts, skip }: { threadId?: string; posts?: AnyPost[]; skip?: string }) {
  const { data, isLoading, isError } = useConversation(posts ? undefined : threadId);
  const all = (posts ?? data?.posts ?? []).filter((p) => p.id !== skip);
  if (isLoading) return <p className="answers fine">Loading the replies</p>;
  if (isError) return <p className="answers fine">The replies did not load. Open it again in a moment.</p>;
  if (!all.length) return null;
  const here = new Set(all.map((p) => p.id));
  const under = (id: string | null) => all.filter((p) => ("withheld" in p || !p.replyTo || !here.has(p.replyTo) ? null : p.replyTo) === id);
  const show = (p: AnyPost, deep: number): ReactNode =>
    "withheld" in p ? (
      <p key={p.id} className="answer-closed">
        <Lock aria-hidden="true" /> {p.requirement}
      </p>
    ) : (
      <Fragment key={p.id}>
        <Answer post={p} threadId={threadId} />
        <Under posts={under(p.id)} show={show} deep={deep} />
      </Fragment>
    );
  return <div className="answers">{under(null).map((p) => show(p, 0))}</div>;
}

/** Three steps in is as far as it goes, so words keep their room on a phone. */
const Under = ({ posts, show, deep }: { posts: AnyPost[]; show: (p: AnyPost, deep: number) => ReactNode; deep: number }) =>
  posts.length > 0 && <div className={deep < 3 ? "answers-under" : "answers-more"}>{posts.map((p) => show(p, deep + 1))}</div>;

function Answer({ post, threadId }: { post: PostView; threadId?: string }) {
  const [answering, setAnswering] = useState(false);
  return (
    <div className="answer">
      <Face author={post.author} seed={post.seed} size={32} />
      <div>
        <div className="answer-words" data-from={post.author.verified ? "expert" : undefined}>
          <By author={post.author} label={post.audienceLabel}>
            {post.starter && <em>Started this</em>}
            <span>{ago(post.createdAt)}</span>
          </By>
          <Body post={post} />
        </div>
        <div className="said-actions">
          <Reactions target={post.id} from={post.reactions} />
          {threadId && (
            <Button type="button" variant="quiet" aria-label={`Reply to ${post.author.name}`} aria-expanded={answering} onClick={() => setAnswering(!answering)}>
              <CornerDownRight aria-hidden="true" /> Reply
            </Button>
          )}
          <PostMenu postId={post.id} mine={post.mine} />
        </div>
        {answering && threadId && <Say place={{ thread: threadId, replyTo: post.id }} placeholder={`Reply to ${post.author.name}`} button="Reply" autoFocus onSaid={() => setAnswering(false)} />}
      </div>
    </div>
  );
}

const Body = ({ post }: { post: PostView }) => (
  <>
    <Words>{post.comment}</Words>
    <Video words={post.comment} />
    {post.imageHash && <PostMedia src={post.imageHash} alt="Added to this post" className="said-picture" />}
  </>
);

/** A link to a video plays right here. */
function Video({ words }: { words: string }) {
  const url = videoIn(words);
  return url ? <Player url={url} title="Video in this post" /> : null;
}

function Face({ author, seed, size }: { author: Author; seed: string; size: number }) {
  const face = <RetroPixelAvatar face={Boolean(author.address)} avatarUrl={author.avatar} seed={seed} size={size} alt="" />;
  return author.address ? (
    <Link href={`/profile/${author.address}`} className="said-face" aria-label={author.name}>
      {face}
    </Link>
  ) : (
    <span className="said-face">{face}</span>
  );
}

function By({ author, label, children }: { author: Author; label: string | null; children: ReactNode }) {
  return (
    <p className="said-by">
      {author.address ? (
        <Link href={`/profile/${author.address}`}>
          <b>{author.name}</b>
        </Link>
      ) : (
        <b>{author.name}</b>
      )}
      {author.verified ? (
        <Link href={`/organisations/${author.verified.team}`} className="said-verified">
          <BadgeCheck aria-hidden="true" /> {author.verified.role ? `${author.verified.role}, ${author.verified.name}` : author.verified.name}
        </Link>
      ) : (
        author.level !== null && <em>Level {author.level}</em>
      )}
      {author.badges.length > 0 && (
        <span className="said-badges" role="img" aria-label={`Badges: ${author.badges.map((b) => b.name).join(", ")}`} title={author.badges.map((b) => b.name).join(", ")}>
          {author.badges.map((b) => b.icon).join(" ")}
        </span>
      )}
      {children}
      {label && (
        <span className="said-closed">
          <Lock aria-hidden="true" /> {label}
        </span>
      )}
    </p>
  );
}
