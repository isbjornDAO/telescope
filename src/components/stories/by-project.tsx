"use client";

import { Link } from "next-view-transitions";
import { FollowButton } from "@/components/community/follow-button";
import { useFollowing } from "@/lib/follow";
import { satThumb } from "@/lib/sightings";
import { STORIES, type Story } from "@/lib/stories";

/** Whose story it is, and one tap to keep up with them. */
export function ByProject({ story, size = 30 }: { story: Story; size?: number }) {
  return (
    <span className="by-project">
      <Link href={`/organisations/${story.id}`}>
        {/* eslint-disable-next-line @next/next/no-img-element */}
        <img src={satThumb(story.id)} alt="" width={size} height={size} loading="lazy" />
        <b>{story.by}</b>
      </Link>
      <FollowButton id={story.id} name={story.by} small />
    </span>
  );
}

/** Every project you do not follow yet. */
export function PickProjects() {
  const { following } = useFollowing();
  const rest = STORIES.filter((s) => !following.includes(s.id));
  if (!rest.length) return null;
  return (
    <section className="pick-projects">
      <h2>{following.length ? "More projects to follow" : "Follow a project and its stories and news land here"}</h2>
      <ul>
        {rest.map((s) => (
          <li key={s.id}>
            <ByProject story={s} size={44} />
          </li>
        ))}
      </ul>
    </section>
  );
}
