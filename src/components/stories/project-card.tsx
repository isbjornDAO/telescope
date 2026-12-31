"use client";

import { forwardRef, type CSSProperties } from "react";
import { Link } from "next-view-transitions";
import { X } from "lucide-react";
import { CommunityIcon } from "@/components/community/communities";
import { FollowButton } from "@/components/community/follow-button";
import { TeamMark } from "@/components/mark";
import { NotConfirmed, OrgTick } from "@/components/organisation/confirmed";
import { SocialLinks } from "@/components/social-links";
import { Face } from "@/components/stories/by-project";
import { NewsLine } from "@/components/stories/stories-news";
import { Button, buttonVariants } from "@/components/ui/button";
import { usePublicTeams } from "@/hooks/use-forum";
import { teamUpdates } from "@/lib/forum/about";
import { CHECKED, shortDate, teamOf } from "@/lib/organisations";
import { storyBoard, type Story } from "@/lib/stories";
import { peopleOf } from "@/lib/team-people";
import { TOPIC_COLOR } from "@/lib/topic-color";

/** How many people and news show here. The rest is on the project's page. */
const PEOPLE = 6;
const NEWS = 3;

interface Props {
  story: Story;
  /** Opened beside something, so it can be closed. */
  onClose?: () => void;
  /** Its own story is already on the page. */
  plain?: boolean;
}

/** Who is behind a story: where to follow them, who is on the team, and what they did last. Nothing before they agreed to be public here. */
export const ProjectCard = forwardRef<HTMLElement, Props>(function ProjectCard({ story, onClose, plain }, ref) {
  const { does, socials, note } = teamOf(story.id);
  const { people = [], ledBy, members } = peopleOf(story.id);
  const news = teamUpdates({ teams: [story.id], today: new Date().toISOString().slice(0, 10) }).slice(0, NEWS);
  if (!usePublicTeams().includes(story.id)) return null;

  return (
    <section ref={ref} tabIndex={-1} className="project-card" aria-label={story.by}>
      <header>
        <TeamMark team={story} />
        <div>
          <h2>
            {story.by} <OrgTick id={story.id} size={18} />
          </h2>
          {does && <p>{does}</p>}
        </div>
        {onClose && (
          <Button type="button" variant="quiet" onClick={onClose} aria-label="Close">
            <X aria-hidden="true" />
          </Button>
        )}
      </header>
      <div className="project-card-follow">
        <FollowButton id={story.id} name={story.by} />
        <SocialLinks of={socials} name={story.by} />
      </div>
      {!plain && (
        <Link href={`/stories/${story.id}`} className="project-card-number" style={{ "--tone": TOPIC_COLOR[story.cat] } as CSSProperties}>
          <CommunityIcon name={storyBoard(story)} /> <b>{story.num}</b> <span>{story.unit}</span>
        </Link>
      )}
      {note && <p className="fine">{note}</p>}
      {(people.length > 0 || ledBy) && (
        <div>
          <h3>Team</h3>
          {people.length > 0 && (
            <ul className="team-list">
              {people.slice(0, PEOPLE).map(({ name, role, links }) => (
                <li key={name}>
                  <Face name={name} />
                  <span>
                    <b>{name}</b> {role}
                  </span>
                  <SocialLinks of={links} name={name} />
                </li>
              ))}
            </ul>
          )}
          {ledBy && <p className="fine">Led by {ledBy.name}.</p>}
          {members && <p className="fine">Made of {members.length} organisations.</p>}
        </div>
      )}
      {news.length > 0 && (
        <div>
          <h3>News</h3>
          <ul className="news-lines">
            {news.map((subject) => (
              <NewsLine key={subject.key} subject={subject} own />
            ))}
          </ul>
        </div>
      )}
      <Link href={`/organisations/${story.id}`} className={buttonVariants({ variant: "plain" })}>
        Full profile
      </Link>
      {story.by !== "Isbjorn" && (
        <p className="fine">
          From their public pages, {shortDate(CHECKED)}. <NotConfirmed id={story.id} name={story.by} />
        </p>
      )}
    </section>
  );
});
