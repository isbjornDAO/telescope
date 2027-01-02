"use client";

import type { MouseEvent } from "react";
import { Link } from "next-view-transitions";
import { FollowButton } from "@/components/community/follow-button";
import { TeamMark } from "@/components/mark";
import { OrgTick } from "@/components/organisation/confirmed";
import { usePublicTeams } from "@/hooks/use-forum";
import { useFollowing } from "@/lib/follow";
import { teamOf } from "@/lib/organisations";
import { STORIES, type Story } from "@/lib/stories";
import { faceOf } from "@/lib/team-people";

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

/** Whose story it is, and one tap to keep up with them. Only their name while they have not agreed to be public here. */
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

/** Every project you do not follow yet. */
export function PickProjects({ onOpen }: { onOpen?: OpenProject }) {
  const { following } = useFollowing();
  const publicTeams = usePublicTeams();
  const rest = STORIES.filter((s) => publicTeams.includes(s.id) && !following.includes(s.id));
  if (!rest.length) return null;
  return (
    <section className="pick-projects">
      <h2>Projects to follow</h2>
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
