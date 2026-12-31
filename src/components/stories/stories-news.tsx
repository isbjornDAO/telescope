"use client";

import { useMemo, useState } from "react";
import { Link } from "next-view-transitions";
import { MessageCircle } from "lucide-react";
import { TeamMark } from "@/components/mark";
import { Button } from "@/components/ui/button";
import { usePublicTeams, useStream, type Filter } from "@/hooks/use-forum";
import { subjectOfItem, teamUpdates, type Subject } from "@/lib/forum/about";
import { shortDate, teamOf } from "@/lib/organisations";

/** How many show before "Show more". */
const FEW = 7;

interface Line { subject: Subject; /** How much was said about it. */ said?: number }

/** One thing a project put out. A tap opens the talk about it, here on Telescope. */
export function NewsLine({ subject: s, said, own }: Line & { /** Under the project's own name already. */ own?: boolean }) {
  const { visit } = teamOf(s.team.id);
  const when = s.kind === "trip" && visit ? `${thisYear(visit.from)} to ${thisYear(visit.to)}` : thisYear(s.date);
  return (
    <li>
      <Link href={`/community?about=${encodeURIComponent(s.key)}`}>
        {!own && <TeamMark team={s.team} />}
        <span>
          <b>{s.title}</b>
          <small>
            {own ? when : `${(s.kind === "trip" && visit?.host) || s.team.by}, ${when}`}
            {!!said && (
              <span>
                <MessageCircle aria-hidden="true" /> {said}
                <span className="sr-only"> comments</span>
              </span>
            )}
          </small>
        </span>
      </Link>
    </li>
  );
}

/** The first few lines: each project's newest, then the newest of the rest, so a busy project does not fill them. */
function fewOf(news: Line[]): Line[] {
  const picked = new Set(news.filter(({ subject }, i) => news.findIndex((line) => line.subject.team.id === subject.team.id) === i).slice(0, FEW));
  for (const line of news) if (picked.size < FEW) picked.add(line);
  return news.filter((line) => picked.has(line));
}

/** "16 Dec". The year only when it is another one. */
const thisYear = (date: string) => shortDate(date).replace(` ${new Date().getUTCFullYear()}`, "");

/** What the projects put out, newest first. Trips to join stand on their own under it. */
export function StoriesNews(filter: Pick<Filter, "board" | "teams" | "busy">) {
  const [all, setAll] = useState(false);
  const { items, hasNextPage, fetchNextPage, isFetchingNextPage } = useStream({ ...filter, place: "news" });
  const { board, teams } = filter;
  const publicTeams = usePublicTeams();
  // Known without the forum, so there is never a wait, and it stays when the forum does not answer.
  const known = useMemo(() => teamUpdates({ board, teams: publicTeams.filter((id) => !teams || teams.includes(id)), today: new Date().toISOString().slice(0, 10) }).map((subject): Line => ({ subject })), [board, teams, publicTeams]);
  const heard = items.flatMap((item): Line[] => {
    const subject = subjectOfItem(item);
    return subject ? [{ subject, said: item.type === "thread" ? item.posts : 0 }] : [];
  });
  const lines = heard.length ? heard : known;
  const news = lines.filter(({ subject }) => subject.kind === "news");
  const trips = lines.filter(({ subject }) => subject.kind === "trip");
  if (!news.length && !trips.length) return null;

  const list = (some: Line[]) => (
    <ul className="news-lines">
      {some.map((line) => (
        <NewsLine key={line.subject.key} {...line} />
      ))}
    </ul>
  );
  return (
    <div className="stories-news">
      {news.length > 0 && (
        <section>
          <h2>News</h2>
          {list(all ? news : fewOf(news))}
          {(all ? hasNextPage : news.length > FEW) && (
            <Button
              type="button"
              variant="plain"
              size="sm"
              disabled={isFetchingNextPage}
              onClick={() => {
                if (all) void fetchNextPage();
                setAll(true);
              }}
            >
              Show more
            </Button>
          )}
        </section>
      )}
      {trips.length > 0 && (
        <section>
          <h2>Trips to join</h2>
          {list(trips)}
        </section>
      )}
    </div>
  );
}
