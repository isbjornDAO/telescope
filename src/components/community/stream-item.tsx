"use client";

import { useEffect, useRef, useState } from "react";
import Image from "next/image";
import Link from "next/link";
import { ArrowUpRight, Lock, MessageCircle, Share2 } from "lucide-react";
import { PostMedia } from "@/components/forum/post-media";
import { RetroPixelAvatar } from "@/components/retro-pixel-avatar";
import { Reactions } from "@/components/community/emoji";
import { PostMenu } from "@/components/community/post-menu";
import { Say } from "@/components/community/say";
import { Words } from "@/components/community/words";
import { useAbout, useConversation } from "@/hooks/use-forum";
import { toast } from "@/hooks/use-toast";
import { ago } from "@/lib/ago";
import { findSubject, isShared, type Subject } from "@/lib/forum/about";
import type { Author } from "@/lib/forum/authors";
import type { PostView, StreamItem as Item, ThreadView, WithheldView } from "@/lib/forum/types";
import { shortDate, teamOf } from "@/lib/organisations";
import { satThumb, satUrl } from "@/lib/sightings";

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
  const subject = findSubject(thread?.about ?? (item.type === "update" ? item.key : null));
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
    <article className="said" data-team={team ? "" : undefined}>
      {team ? <TeamPost subject={team} /> : thread && <PersonPost thread={thread} about={subject} />}
      <div className="said-actions">
        {(team || first) && <Reactions target={team ? team.key : first!.id} from={team ? item.reactions : first!.reactions} />}
        <button type="button" className="tool said-reply" onClick={show} aria-label={answers > 0 ? `${answers} ${answers === 1 ? "reply" : "replies"}. Write one` : undefined}>
          <MessageCircle aria-hidden="true" />
          {answers > 0 ? <>{answers}<span>{answers === 1 ? "reply" : "replies"}</span></> : team ? "Talk about it" : "Reply"}
        </button>
        <button type="button" className="tool" aria-label="Share" title="Share" onClick={() => share(link)}>
          <Share2 aria-hidden="true" />
        </button>
      </div>
      {open && (thread || posts) ? (
        <Answers threadId={posts ? undefined : thread?.id} posts={posts} skip={team ? undefined : first?.id} />
      ) : (
        preview.length > 0 && (
          <div className="answers">
            {answers > preview.length && (
              <button type="button" className="answers-all" onClick={() => setOpen(true)}>
                See all {answers} replies
              </button>
            )}
            {preview.map((p) => (
              <Answer key={p.id} post={p} />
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
        {subject && <h2>{subject}</h2>}
        <Body post={first} />
      </div>
      <PostMenu postId={first.id} mine={first.mine} />
    </div>
  );
}

function TeamPost({ subject }: { subject: Subject }) {
  const { team, kind, title, line, url, photo, date } = subject;
  const visit = kind === "trip" ? teamOf(team.id).visit : undefined;
  return (
    <div className="said-team" data-kind={kind}>
      <span className="said-photo">
        <Image src={kind === "news" ? satThumb(photo) : satUrl(photo)} alt="" fill sizes={kind === "news" ? "120px" : "640px"} />
      </span>
      <div>
        <p className="said-by">
          <Link href={`/community?team=${team.id}`}>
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
            {visit ? "Book with them" : `Source: ${team.by}`} <ArrowUpRight aria-hidden="true" />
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
      <Answers posts={data?.posts ?? NONE} />
      <Say place={{ about }} placeholder="Say something about this story" />
    </section>
  );
}

/** Everything said, in order. */
function Answers({ threadId, posts, skip }: { threadId?: string; posts?: AnyPost[]; skip?: string }) {
  const { data, isLoading, isError } = useConversation(threadId);
  const all = (posts ?? data?.posts ?? []).filter((p) => p.id !== skip);
  if (isLoading) return <p className="answers fine">Loading the replies</p>;
  if (isError) return <p className="answers fine">The replies did not load. Open it again in a moment.</p>;
  if (!all.length) return null;
  return (
    <div className="answers">
      {all.map((p) =>
        "withheld" in p ? (
          <p key={p.id} className="answer-closed">
            <Lock aria-hidden="true" /> {p.requirement}
          </p>
        ) : (
          <Answer key={p.id} post={p} />
        )
      )}
    </div>
  );
}

function Answer({ post }: { post: PostView }) {
  return (
    <div className="answer">
      <Face author={post.author} seed={post.seed} size={32} />
      <div>
        <div className="answer-words">
          <By author={post.author} label={post.audienceLabel}>
            {post.starter && <em>Started this</em>}
            <span>{ago(post.createdAt)}</span>
          </By>
          <Body post={post} />
        </div>
        <div className="said-actions">
          <Reactions target={post.id} from={post.reactions} />
          <PostMenu postId={post.id} mine={post.mine} />
        </div>
      </div>
    </div>
  );
}

const Body = ({ post }: { post: PostView }) => (
  <>
    <Words>{post.comment}</Words>
    {post.imageHash && <PostMedia src={post.imageHash} alt="Added to this post" className="said-picture" />}
  </>
);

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

function By({ author, label, children }: { author: Author; label: string | null; children: React.ReactNode }) {
  return (
    <p className="said-by">
      {author.address ? (
        <Link href={`/profile/${author.address}`}>
          <b>{author.name}</b>
        </Link>
      ) : (
        <b>{author.name}</b>
      )}
      {author.level !== null && <em>Level {author.level}</em>}
      {children}
      {label && (
        <span className="said-closed">
          <Lock aria-hidden="true" /> {label}
        </span>
      )}
    </p>
  );
}
