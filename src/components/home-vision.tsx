"use client";

import Image from "next/image";
import { Link } from "next-view-transitions";
import { formatDistanceToNow } from "date-fns";
import { useWorldQuery } from "@/hooks/use-world";
import { useTrendingThreads } from "@/hooks/use-forum";
import { HomeHero } from "@/components/home/hero";
import { PhotoCredit, StoryPhoto } from "@/components/stories/story-photo";
import { StoryMeta, StoryNumber } from "@/components/stories/story-row";
import { latestNews, shortDate, upcomingVisits } from "@/lib/organisations";
import { QUESTION } from "@/lib/vote";
import { STORIES, findStory, type Story } from "@/lib/stories";

const pick = (ids: string[]) => ids.map(findStory).filter((s): s is Story => Boolean(s));
/** One big story, four from other topics, and the bears to finish. */
const LEAD = STORIES[0];
const MORE = pick(["moana", "rfcx", "coral", "watttime"]);
const ICE = findStory("map");

interface LiveResearch {
  id: string;
  number: number;
  question: string;
  bounty: string;
  deadline: string;
  minWordCount: number;
  status: string;
  entries?: number;
}

interface SeasonRow {
  number: number;
  name: string;
  theme: string;
  researchQuestion: string;
  phase: string;
  status: string;
}

interface BoardProject {
  id: string;
  title: string;
  summary: string;
  categoryLabel: string;
  columnLabel: string;
  column: string;
  owner: { handle: string | null; address: string };
  crew: { name: string; slug: string } | null;
  updatedAt: string;
}

interface BoardPayload {
  projects: BoardProject[];
}

function Waiting({ rows }: { rows: number }) {
  return (
    <div className="home-waiting" aria-label="Loading">
      {Array.from({ length: rows }, (_, i) => (
        <span key={i} />
      ))}
    </div>
  );
}

/** Homepage: the Earth, then stories, then what people are saying and making. */
export function HomeVision() {
  const { data: research } = useWorldQuery<LiveResearch | null>(["research", "live"], "/api/world/research/live");
  const { data: seasons } = useWorldQuery<SeasonRow[]>(["seasons"], "/api/world/seasons");
  const { data: board, isLoading: projectsLoading } = useWorldQuery<BoardPayload>(
    ["builder-projects"],
    "/api/world/builder-projects"
  );
  const { data: trending = [], isLoading: threadsLoading } = useTrendingThreads();

  const season = seasons?.find((s) => s.phase === "building" || s.phase === "voting");
  const threads = trending.slice(0, 5);
  const [news] = latestNews();
  const today = new Date().toISOString();
  const [visit] = upcomingVisits(today.slice(0, 10));
  const voting = today < QUESTION.closes;
  const projects = (board?.projects ?? []).slice(0, 4);

  return (
    <div className="home">
      <HomeHero />

      <section className="home-wrap home-now" aria-label="Happening now">
        {voting && (
          <Link href="/vote">
            <span>Vote</span>
            <b>{QUESTION.ask}</b>
          </Link>
        )}
        {visit && (
          <Link href={`/organisations/${visit.story.id}`}>
            <span>Join a team, {shortDate(visit.from)}</span>
            <b>{visit.title}</b>
          </Link>
        )}
        {news && (
          <a href={news.url} target="_blank" rel="noopener noreferrer">
            <span>
              {news.story.by}, {shortDate(news.date)}
            </span>
            <b>{news.title}</b>
          </a>
        )}
      </section>

      <section className="home-lead">
        <Link href={`/stories/${LEAD.id}`} className="home-lead-photo" tabIndex={-1} aria-hidden="true">
          <StoryPhoto story={LEAD} sizes="(min-width: 900px) 62vw, 100vw" grow />
        </Link>
        <Link href={`/stories/${LEAD.id}`} className="home-lead-text">
          <StoryNumber story={LEAD} />
          <h2>{LEAD.head}</h2>
          <p>{LEAD.dek}</p>
        </Link>
        <PhotoCredit story={LEAD} />
      </section>

      <section className="home-wrap">
        <div className="home-four">
          {MORE.map((story) => (
            <Link key={story.id} href={`/stories/${story.id}`}>
              <StoryPhoto story={story} sizes="(min-width: 900px) 280px, 50vw" grow />
              <StoryMeta story={story} />
              <h3>{story.head}</h3>
            </Link>
          ))}
        </div>
        <nav className="home-ways" aria-label="More stories">
          <Link href="/stories">All {STORIES.length} stories</Link>
        </nav>
      </section>

      <section className="home-talk">
        <div className="home-wrap home-talk-in">
          <div className="home-talk-ask">
            <h2>What do you make of it?</h2>
            <Link href="/community" className="home-composer">
              <span>Say something to the community</span>
              <b className="sun-button">Post</b>
            </Link>
            <a href="https://discord.gg/K4z7xxFVGc" target="_blank" rel="noreferrer">
              Or talk live on Discord
            </a>
            <Image src="/stickers/sticker6.png" alt="" width={300} height={300} className="home-talk-bear" />
          </div>
          {threadsLoading ? (
            <Waiting rows={4} />
          ) : threads.length === 0 ? (
            <p className="home-empty">Nobody has posted yet. The first word is yours.</p>
          ) : (
            <ul className="home-threads">
              {threads.map((thread) => (
                <li key={thread.id}>
                  <Link href={`/forum/thread/${thread.id}`}>
                    <strong>{thread.subject || thread.posts?.[0]?.comment || "Untitled thread"}</strong>
                    <span>
                      {thread.boardName}, {formatDistanceToNow(new Date(thread.bumpedAt), { addSuffix: true })}
                    </span>
                    <em>
                      {thread.replyCount} {thread.replyCount === 1 ? "reply" : "replies"}
                    </em>
                  </Link>
                </li>
              ))}
            </ul>
          )}
        </div>
      </section>

      <section className="home-wrap home-build">
        <div className="home-build-head">
          <h2>People are building</h2>
          <Link href="/projects">See every project</Link>
        </div>
        {projectsLoading ? (
          <Waiting rows={2} />
        ) : projects.length === 0 ? (
          <p className="home-empty">
            No projects yet. <Link href="/projects">Add yours</Link>
          </p>
        ) : (
          <ul className="home-projects">
            {projects.map((project) => (
              <li key={project.id}>
                <Link href="/projects">
                  <span>{project.categoryLabel}</span>
                  <h3>{project.title}</h3>
                  <p>{project.summary}</p>
                </Link>
              </li>
            ))}
          </ul>
        )}
        {(research || season) && (
          <ul className="home-open">
            {research && (
              <li>
                <Link href="/research">
                  <span>Open research question, {research.bounty}, due {new Date(research.deadline).toLocaleDateString()}</span>
                  <strong>{research.question}</strong>
                </Link>
              </li>
            )}
            {season && (
              <li>
                <Link href={`/tournaments/${season.number}`}>
                  <span>
                    {season.name} is {season.phase}
                  </span>
                  <strong>{season.theme || season.researchQuestion}</strong>
                </Link>
              </li>
            )}
          </ul>
        )}
      </section>

      {ICE && (
        <section className="home-ice">
          <StoryPhoto story={ICE} sizes="100vw" grow />
          <Link href={`/stories/${ICE.id}`}>
            <StoryNumber story={ICE} />
            <h2>{ICE.head}</h2>
          </Link>
          <PhotoCredit story={ICE} />
        </section>
      )}
    </div>
  );
}
