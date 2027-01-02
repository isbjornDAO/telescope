"use client";

import { Children, Fragment, useEffect, useRef, useState, type ReactElement, type ReactNode } from "react";
import Link from "next/link";
import { ArrowUpRight, CalendarDays, Lock, MessageCircle, Share, Trophy } from "lucide-react";
import { EventFacts, EventPicture } from "@/components/community/event-card";
import { Button } from "@/components/ui/button";
import { TeamMark } from "@/components/mark";
import { PostMedia } from "@/components/forum/post-media";
import { RetroPixelAvatar } from "@/components/retro-pixel-avatar";
import { shortName } from "@/components/community/communities";
import { Reactions } from "@/components/community/emoji";
import { MediaCard } from "@/components/community/media";
import { OrgTick } from "@/components/organisation/confirmed";
import { OrgLink } from "@/components/organisation/org-link";
import { PersonCard, ringOn } from "@/components/community/person-card";
import { PostMenu } from "@/components/community/post-menu";
import { Say } from "@/components/community/say";
import { Words } from "@/components/community/words";
import { StoryPhoto } from "@/components/stories/story-photo";
import { Tick } from "@/components/tick";
import { useAbout, useConversation, usePublicTeams } from "@/hooks/use-forum";
import { toast } from "@/hooks/use-toast";
import { ago } from "@/lib/ago";
import { isShared, subjectOfItem, type Subject } from "@/lib/forum/about";
import type { PostView, StreamItem as Item, ThreadView, WithheldView } from "@/lib/forum/types";
import { tripOf } from "@/lib/happenings";
import { until } from "@/lib/live";
import { mediaFrom, mediaIn } from "@/lib/post-media";
import { SIGHTINGS, sightingDate } from "@/lib/sightings";
import { shortDate, teamOf } from "@/lib/organisations";
import { ISBJORN } from "@/lib/partners";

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
      {team ? <TeamHead subject={team} /> : thread && <PostHead thread={thread} about={subject} />}
      <div className="said-in">
        {team ? <News subject={team} /> : thread && first && <Body post={first} title={thread.subject} event={thread.event} whole={startOpen} />}
        {(team || first) && (
          <div className="said-actions">
            <Reactions
              target={team ? team.key : first!.id}
              from={team ? item.reactions : first!.reactions}
              end={
                <Button type="button" variant="quiet" aria-label="Share" title="Share" onClick={() => share(link)}>
                  <Share aria-hidden="true" />
                </Button>
              }
            >
              <Button type="button" variant="quiet" onClick={show} title={may ? "Reply" : "Comments"} aria-expanded={may ? undefined : open} aria-label={`${answers > 0 ? `${answers} ${answers === 1 ? "comment" : "comments"}. ` : ""}${may ? "Write one" : item.example ? "Read them" : "Verified people reply here"}`}>
                <MessageCircle aria-hidden="true" /> {answers > 0 && answers} {!may && !item.example && <Lock className="tool-lock" aria-hidden="true" />}
              </Button>
            </Reactions>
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
                <Lock aria-hidden="true" />
                <span>
                  Verified people reply here. <Link href={team ? `/community?team=${team.team.id}` : `/community?board=${thread?.board.name}`}>Write your own post</Link>
                </span>
              </>
            )}
          </p>
        )}
        {answer && may && (
          <Say
            ref={box}
            signed={item.official}
            place={thread ? { thread: thread.id } : { about: team!.key }}
            placeholder={team ? "What do you think?" : thread?.event ? "Ask a question" : "Write a reply"}
            button="Reply"
            onSaid={() => setOpen(true)}
          />
        )}
      </div>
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

/** A time or a date stays on one line. */
const whole = (words: string) => words.replace(/ /g, "\u00a0");

/** Who it is from, on one line: the face, the name and its tick, then the rest in small grey. What does not fit ends in dots. */
function Head({ face, name, href, tick, rank, menu, opens, children }: { face: ReactNode; name: string; href?: string | null; tick?: ReactNode; /** After the name and its tick. */ rank?: ReactNode; menu?: ReactNode; /** Puts the name inside whatever opens on it. */ opens?: (name: ReactElement) => ReactNode; children: ReactNode }) {
  const named = href ? <Link href={href}>{name}</Link> : <span>{name}</span>;
  return (
    <header className="said-head">
      {face}
      <p className="said-name">
        {opens ? opens(named) : named}
        {tick}
      </p>
      {rank}
      <p className="said-facts">
        {Children.toArray(children).map((fact, i) => (
          <Fragment key={i}>
            {i > 0 && "\u00a0· "}
            {fact}
          </Fragment>
        ))}
      </p>
      {menu}
    </header>
  );
}

function PersonHead({ post, closed = post.audienceLabel, menu, size, children }: { post: PostView; /** Who can read it, when that is not everyone. */ closed?: string | null; menu?: ReactNode; size: number; children: ReactNode }) {
  const { author, seed } = post;
  const picture = <RetroPixelAvatar face={Boolean(author.address)} avatarUrl={author.avatar} seed={seed} size={size} alt="" />;
  const profile = author.address && `/profile/${author.address}`;
  const ring = ringOn(author);
  const { verified, trophies } = author;
  const best = trophies?.best ?? undefined;
  // How many trophies, beside the name. A tap on it goes to the profile, where they are.
  const won = trophies?.won ? (
    <>
      <Trophy aria-hidden="true" />
      {trophies.won}
      <span className="sr-only"> {trophies.won === 1 ? "trophy" : "trophies"}</span>
    </>
  ) : null;
  return (
    <Head
      face={
        <PersonCard post={post}>
          {profile ? <Link href={profile} className="said-face ringed" data-ring={ring} tabIndex={-1} aria-hidden="true">{picture}</Link> : <span className="said-face ringed" data-ring={ring}>{picture}</span>}
        </PersonCard>
      }
      name={author.name}
      href={profile}
      opens={(name) => <PersonCard post={post}>{name}</PersonCard>}
      tick={verified && <Tick kind="person" />}
      rank={won && <PersonCard post={post}>{profile ? <Link href={profile} className="said-rank" data-ring={best} tabIndex={-1}>{won}</Link> : <span className="said-rank" data-ring={best}>{won}</span>}</PersonCard>}
      menu={menu}
    >
      {closed && (
        <span className="said-closed">
          <Lock aria-hidden="true" /> {closed}
        </span>
      )}
      {children}
      {verified && <OrgLink id={verified.team}>{verified.role ? `${verified.role}, ${verified.name}` : verified.name}</OrgLink>}
    </Head>
  );
}

const KINDS = { build: "Building", compete: "Competing" };

function PostHead({ thread, about }: { thread: ThreadView; about?: Subject }) {
  const { first, board, pinned, kind } = thread;
  if (!first) return <p className="answer-closed">{thread.gone ?? "The first post here was taken down or deleted."}</p>;
  return (
    <PersonHead post={first} closed={thread.audienceLabel} size={28} menu={!thread.example && <PostMenu postId={first.id} mine={first.mine} thread={{ id: thread.id, pinned, board: board.name }} />}>
      {pinned && "Pinned"}
      {kind && KINDS[kind]}
      {about ? <Link href={`/community?team=${about.team.id}`}>{about.team.by}</Link> : <Link href={`/community?board=${board.name}`}>{shortName(board.name)}</Link>}
      <Link href={`/forum/thread/${thread.id}`}>{whole(ago(first.createdAt))}</Link>
      {thread.example && "Example"}
    </PersonHead>
  );
}

function TeamHead({ subject: { team: about, kind, date, board } }: { subject: Subject }) {
  // Isbjorn writes the stories. One about an organisation that has not agreed to be here is not shown as if they said it.
  const agreed = usePublicTeams().includes(about.id);
  const team = kind === "story" && !agreed ? ISBJORN : about;
  const page = `/organisations/${team.id}`;
  return (
    <Head
      face={<Link href={page} className="said-face" tabIndex={-1} aria-hidden="true"><TeamMark team={team} /></Link>}
      name={team.by}
      href={page}
      tick={<OrgTick id={team.id} />}
    >
      <Link href={`/community?board=${board}`}>{shortName(board)}</Link>
      {kind === "trip" ? "Trip" : kind === "news" ? whole(shortDate(date)) : team === about ? "Story" : `Story about ${about.by}`}
    </Head>
  );
}

function News({ subject: { team, kind, title, line, url, by, photo } }: { subject: Subject }) {
  const media = url ? mediaFrom(url) : null;
  const visit = kind === "trip" ? teamOf(team.id).visit : undefined;
  const trip = visit && tripOf({ ...visit, story: team });
  return (
    <>
      <h2>{title}</h2>
      {line && <p>{line}</p>}
      {trip && <EventFacts h={trip} />}
      {trip && <EventPicture h={trip} wide />}
      {kind === "story" && SIGHTINGS[photo] && (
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
    </>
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
      <PersonHead post={post} size={24} menu={!post.id.startsWith("example-") && <PostMenu postId={post.id} mine={post.mine} />}>
        {post.starter && whole("Started this")}
        <time dateTime={post.createdAt}>{whole(ago(post.createdAt))}</time>
      </PersonHead>
      <div className="said-in">
        <Body post={post} />
        <div className="said-actions">
          <Reactions target={post.id} from={post.reactions}>
            {threadId && (
              <Button type="button" variant="quiet" title="Reply" aria-label={`Reply to ${post.author.name}`} aria-expanded={answering} onClick={() => setAnswering(!answering)}>
                <MessageCircle aria-hidden="true" />
              </Button>
            )}
          </Reactions>
        </div>
        {answering && threadId && <Say place={{ thread: threadId, replyTo: post.id }} placeholder={`Reply to ${post.author.name}`} button="Reply" autoFocus signed={signed} onSaid={() => setAnswering(false)} />}
      </div>
    </div>
  );
}

/** What they wrote, then what it shows. A link that opens into a video or a card is not written out twice. */
function Body({ post, title, event, whole }: { post: PostView; title?: string | null; event?: ThreadView["event"]; /** On its own page, where nothing folds. */ whole?: boolean }) {
  const { media, text } = mediaIn(post.comment);
  return (
    <>
      {title && <h2>{title}</h2>}
      {text && <Words whole={whole}>{text}</Words>}
      {media && <MediaCard media={media} />}
      {post.imageHash && <PostMedia src={post.imageHash} alt="Added to this post" className="said-picture" />}
      {event && (
        <Link href={`/calendar?event=${event.id}`} className="said-event">
          <CalendarDays aria-hidden="true" />
          <span>
            <b>{event.title}</b> {when(event.startsAt, event.endsAt)}
          </span>
        </Link>
      )}
    </>
  );
}
