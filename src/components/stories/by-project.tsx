"use client";

import type { MouseEvent } from "react";
import { Link } from "next-view-transitions";
import { FollowButton } from "@/components/community/follow-button";
import { TeamMark } from "@/components/mark";
import { OrgTick } from "@/components/organisation/confirmed";
import { SocialIcon } from "@/components/social-links";
import { usePublicTeams } from "@/hooks/use-forum";
import { useFollowing } from "@/lib/follow";
import { teamOf } from "@/lib/organisations";
import { PLACES, SOCIAL_PLACES, type Socials } from "@/lib/socials";
import { STORIES, type Story } from "@/lib/stories";
import { faceOf, peopleOf } from "@/lib/team-people";

/** Shows a project beside the list. Without it, a project's name leads to its page. */
export type OpenProject = (id: string) => void;

/** A plain tap opens the project here. A new tab still gets its page. */
const here = (id: string, onOpen?: OpenProject) =>
  onOpen &&
  ((e: MouseEvent) => {
    if (e.metaKey || e.ctrlKey || e.shiftKey || e.altKey) return;
    e.preventDefault();
    onOpen(id);
  });

interface Props { story: Story; big?: boolean; /** A word or two beside the name. */ note?: string; onOpen?: OpenProject }

/** Whose story it is, and one tap to keep up with them. Only their name while they are not public here. */
export function ByProject({ story, big, note, onOpen }: Props) {
  const shown = usePublicTeams().includes(story.id);
  const who = (
    <>
      <TeamMark team={story} />
      <span>
        <b>{story.by}</b>
        {shown && <OrgTick id={story.id} />}
        {note && <small>{note}</small>}
      </span>
    </>
  );
  return (
    <div className={big ? "by-project big" : "by-project"}>
      {shown ? <Link href={`/organisations/${story.id}`} onClick={here(story.id, onOpen)} className="by-name">{who}</Link> : <span className="by-name">{who}</span>}
      <FollowButton id={story.id} name={story.by} small />
    </div>
  );
}

export const Face = ({ name }: { name: string }) => <i className="face" aria-hidden="true">{faceOf(name)}</i>;

/** Who is on it, and where else to follow them. What the story says while they are not public here. */
export function ByTeam({ story, onOpen }: Pick<Props, "story" | "onOpen">) {
  const shown = usePublicTeams().includes(story.id);
  if (!shown) return <p>{story.dek}</p>;
  const { people = [], ledBy } = peopleOf(story.id);
  const lead = people[0]?.name ?? ledBy?.name;
  return (
    <div className="by-team">
      {lead && (
        <Link href={`/organisations/${story.id}`} onClick={here(story.id, onOpen)} aria-label={`The team at ${story.by}`}>
          {people.length > 0 && <span>{people.slice(0, 3).map(({ name }) => <Face key={name} name={name} />)}</span>}
          <b>{lead}</b>
          {people.length > 1 && ` + ${people.length - 1}`}
        </Link>
      )}
      <SocialIcons of={teamOf(story.id).socials} name={story.by} />
    </div>
  );
}

/** The same places as SocialLinks, as marks only. */
export function SocialIcons({ of: links, name }: { of?: Socials; name: string }) {
  const places = SOCIAL_PLACES.filter((p) => links?.[p]);
  if (!places.length) return null;
  return (
    <ul className="social-icons">
      {places.map((p) => (
        <li key={p}>
          <a href={links![p]} target="_blank" rel="noopener noreferrer nofollow" aria-label={`${name} on ${PLACES[p].name}`} title={PLACES[p].name}>
            <SocialIcon place={p} />
          </a>
        </li>
      ))}
    </ul>
  );
}

/** Every project you do not follow yet. */
export function PickProjects({ onOpen }: { onOpen?: OpenProject }) {
  const { following } = useFollowing();
  const publicTeams = usePublicTeams();
  const rest = STORIES.filter((s) => publicTeams.includes(s.id) && !following.includes(s.id));
  if (!rest.length) return null;
  return (
    <section className="pick-projects">
      <h2>{following.length ? "More projects to follow" : "Follow a project and its stories and news land here"}</h2>
      <ul>
        {rest.map((s) => (
          <li key={s.id}>
            <ByProject story={s} big note={teamOf(s.id).does} onOpen={onOpen} />
          </li>
        ))}
      </ul>
    </section>
  );
}
