"use client";

import { Link } from "next-view-transitions";
import { FollowButton } from "@/components/community/follow-button";
import { TeamMark } from "@/components/mark";
import { usePublicTeams } from "@/hooks/use-forum";
import { useFollowing } from "@/lib/follow";
import { STORIES, type Story } from "@/lib/stories";

/** Whose story it is, and one tap to keep up with them. Only their name while they are not public here. */
export function ByProject({ story, big }: { story: Story; big?: boolean }) {
  if (!usePublicTeams().includes(story.id)) return <span className="by-project"><b>{story.by}</b></span>;
  return (
    <span className={big ? "by-project big" : "by-project"}>
      <Link href={`/organisations/${story.id}`}>
        <TeamMark team={story} />
        <b>{story.by}</b>
      </Link>
      <FollowButton id={story.id} name={story.by} small />
    </span>
  );
}

/** Every project you do not follow yet. */
export function PickProjects() {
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
            <ByProject story={s} big />
          </li>
        ))}
      </ul>
    </section>
  );
}
