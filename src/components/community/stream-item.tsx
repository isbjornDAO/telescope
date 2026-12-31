"use client";

import { Fragment, useEffect, useRef, useState, type ReactNode } from "react";
import Link from "next/link";
import { ArrowUpRight, CalendarDays, Hammer, Lock, MessageCircle, Pin, Share, Trophy } from "lucide-react";
import { Button } from "@/components/ui/button";
import { TeamMark } from "@/components/mark";
import { PostMedia } from "@/components/forum/post-media";
import { RetroPixelAvatar } from "@/components/retro-pixel-avatar";
import { shortName } from "@/components/community/communities";
import { Reactions } from "@/components/community/emoji";
import { MediaCard } from "@/components/community/media";
import { OrgTick } from "@/components/organisation/confirmed";
import { PostMenu } from "@/components/community/post-menu";
import { Say } from "@/components/community/say";
import { Words } from "@/components/community/words";
import { StoryPhoto } from "@/components/stories/story-photo";
import { Tick } from "@/components/tick";
import { useAbout, useConversation } from "@/hooks/use-forum";
import { toast } from "@/hooks/use-toast";
import { ago } from "@/lib/ago";
import { isShared, subjectOfItem, type Subject } from "@/lib/forum/about";
import type { Author } from "@/lib/forum/authors";
import type { PostKind, PostView, StreamItem as Item, ThreadView, WithheldView } from "@/lib/forum/types";
import { until } from "@/lib/live";
import { mediaFrom, mediaIn } from "@/lib/post-media";
import { SIGHTINGS, sightingDate } from "@/lib/sightings";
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
  // Drawn before the server has answered, it says nothing about replying, and that means no.
  const may = item.canReply === true;
  const show = () => {
    if (!may) return setOpen(!open);
    setOpen(true);
    setAnswer(true);
    if (answer) box.current?.focus();
  };

  return (
    <article className="said">
      {team ? <TeamPost subject={team} /> : thread && <PersonPost thread={thread} about={subject} />}
      {(team || first) && (
        <div className="said-actions">
          <Reactions target={team ? team.key : first!.id} from={team ? item.reactions : first!.reactions}>
            <Button type="button" variant="quiet" onClick={show} title={may ? "Reply" : "Comments"} aria-expanded={may ? undefined : open} aria-label={`${answers > 0 ? `${answers} ${answers === 1 ? "comment" : "comments"}. ` : ""}${may ? "Write one" : item.example ? "Read them" : "Verified people reply here"}`}>
              <MessageCircle aria-hidden="true" /> {answers > 0 && answers} {!may && !item.example && <Lock className="tool-lock" aria-hidden="true" />}
            </Button>
          </Reactions>
          <Button type="button" variant="quiet" aria-label="Share" title="Share" onClick={() => share(link)}>
            <Share aria-hidden="true" />
          </Button>
          {!team && !item.example && first && thread && <PostMenu postId={first.id} mine={first.mine} thread={{ id: thread.id, pinned: thread.pinned, board: thread.board.name }} />}
        </div>
      )}
      {open && (thread || posts) ? (
        <Answers threadId={thread?.id} posts={posts} skip={team ? undefined : first?.id} may={may} />
      ) : (
        preview.length > 0 && (
          <div className="answers">
            {answers > preview.length && (
              <button type="button" className="answers-all" onClick={() => setOpen(true)}>
                See all {answers} replies
              </button>
            )}
            {preview.map((p) => (
              <Answer key={p.id} post={p} threadId={may ? thread?.id : undefined} signed={item.official} />
            ))}
          </div>
        )
      )}
      {open && !may && (
        <p className="answer-closed">
          {item.example ? (
            "An example, so you can see how it looks. Real posts can be answered."
          ) : (
            <>
              <Lock aria-hidden="true" /> Verified people reply here. <Link href={team ? `/community?team=${team.team.id}` : `/community?board=${thread?.board.name}`}>Write your own post</Link>
            </>
          )}
        </p>
      )}
      {answer && may && (
        <Say
          ref={box}
          signed={item.official}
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
      <Face author={first.author} seed={first.seed} size={44} />
      <div>
        {(thread.pinned || thread.kind) && (
          <p className="said-note">
            {thread.pinned && <span><Pin aria-hidden="true" /> Pinned</span>}
            {thread.kind && <Kind kind={thread.kind} />}
          </p>
        )}
        <By author={first.author} label={thread.audienceLabel}>
          {about ? <Link href={`/community?team=${about.team.id}`} className="said-where">{about.team.by}</Link> : <Link href={`/community?board=${board.name}`} className="said-where">{shortName(board.name)}</Link>}
          <Link href={`/forum/thread/${thread.id}`} className="said-when">{ago(first.createdAt)}</Link>
          {thread.example && <span className="said-where">Example</span>}
        </By>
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
    </div>
  );
}

function TeamPost({ subject }: { subject: Subject }) {
  const { team, kind, title, line, url, date, by, photo } = subject;
  const media = url ? mediaFrom(url) : null;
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
          {!visit?.host && <OrgTick id={team.id} />}
          {!visit && <Link href={`/community?board=${subject.board}`} className="said-where">{shortName(subject.board)}</Link>}
          <span className="said-when">{visit ? `${shortDate(visit.from)} to ${shortDate(visit.to)}` : kind === "news" ? shortDate(date) : "Story"}</span>
        </p>
        <h2>{title}</h2>
        {line && <p>{line}</p>}
        {visit && <p>{visit.price}.</p>}
        {(kind === "story" || visit) && SIGHTINGS[photo] && (
          <figure className="said-place">
            <StoryPhoto story={{ ...team, id: photo }} sizes="(max-width: 767px) 100vw, 560px" />
            <figcaption>{SIGHTINGS[photo].what}, {sightingDate(SIGHTINGS[photo])}. Contains modified Copernicus Sentinel data.</figcaption>
          </figure>
        )}
        {media && <MediaCard media={media} />}
        {kind === "story" ? (
          <Link href={`/stories/${team.id}`} className="said-source">
            Read the story
          </Link>
        ) : media?.site ? null : (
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
      <Answers threadId={data?.item.type === "thread" ? data.item.id : undefined} posts={data?.posts ?? NONE} may />
      <Say place={{ about }} placeholder="Say something about this story" />
    </section>
  );
}

const KINDS = { build: { label: "Building", Icon: Hammer }, compete: { label: "Competing", Icon: Trophy } };

function Kind({ kind }: { kind: PostKind }) {
  const { label, Icon } = KINDS[kind];
  return (
    <span>
      <Icon aria-hidden="true" /> {label}
    </span>
  );
}

const when = (starts: string, ends: string, now = Date.now()) =>
  now < Date.parse(starts) ? `starts in ${until(starts, now)}` : now < Date.parse(ends) ? "is on now" : "has ended. Watch it back";

/** Everything said, in order. An answer to an answer sits under it. */
function Answers({ threadId, posts, skip, may }: { threadId?: string; posts?: AnyPost[]; skip?: string; /** This reader may reply. */ may: boolean }) {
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
        <Answer post={p} threadId={may ? threadId : undefined} signed={data?.thread.official} />
        <Under posts={under(p.id)} show={show} deep={deep} />
      </Fragment>
    );
  return <div className="answers">{under(null).map((p) => show(p, 0))}</div>;
}

/** Three steps in is as far as it goes, so words keep their room on a phone. */
const Under = ({ posts, show, deep }: { posts: AnyPost[]; show: (p: AnyPost, deep: number) => ReactNode; deep: number }) =>
  posts.length > 0 && <div className={deep < 3 ? "answers-under" : "answers-more"}>{posts.map((p) => show(p, deep + 1))}</div>;

function Answer({ post, threadId, signed }: { post: PostView; /** Only when this reader may reply. */ threadId?: string; signed?: boolean }) {
  const [answering, setAnswering] = useState(false);
  return (
    <div className="answer">
      <Face author={post.author} seed={post.seed} size={32} />
      <div>
        <By author={post.author} label={post.audienceLabel}>
          {post.starter && <span className="said-where">Started this</span>}
          <span className="said-when">{ago(post.createdAt)}</span>
        </By>
        <Body post={post} />
        <div className="said-actions">
          <Reactions target={post.id} from={post.reactions}>
            {threadId && (
              <Button type="button" variant="quiet" title="Reply" aria-label={`Reply to ${post.author.name}`} aria-expanded={answering} onClick={() => setAnswering(!answering)}>
                <MessageCircle aria-hidden="true" />
              </Button>
            )}
          </Reactions>
          {!post.id.startsWith("example-") && <PostMenu postId={post.id} mine={post.mine} />}
        </div>
        {answering && threadId && <Say place={{ thread: threadId, replyTo: post.id }} placeholder={`Reply to ${post.author.name}`} button="Reply" autoFocus signed={signed} onSaid={() => setAnswering(false)} />}
      </div>
    </div>
  );
}

/** What they wrote, then what it shows. A link that opens into a video or a card is not written out twice. */
function Body({ post }: { post: PostView }) {
  const { media, text } = mediaIn(post.comment);
  return (
    <>
      {text && <Words>{text}</Words>}
      {media && <MediaCard media={media} />}
      {post.imageHash && <PostMedia src={post.imageHash} alt="Added to this post" className="said-picture" />}
    </>
  );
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
      {author.verified && (
        <>
          <Tick kind="person" />
          <Link href={`/organisations/${author.verified.team}`} className="said-role">
            {author.verified.role ? `${author.verified.role}, ${author.verified.name}` : author.verified.name}
          </Link>
        </>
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
