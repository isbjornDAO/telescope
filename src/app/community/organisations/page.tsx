import type { Metadata } from "next";
import { Link } from "next-view-transitions";
import { CommunityTabs } from "@/components/community/community-tabs";
import { FollowButton } from "@/components/community/follow-button";
import { TeamNewsList } from "@/components/community/team-news";
import { VisitCard } from "@/components/community/visit-card";
import { latestNews, upcomingVisits } from "@/lib/organisations";
import { STORIES } from "@/lib/stories";

export const metadata: Metadata = { title: "Organisations", description: "The teams behind the stories: what they are doing, and how to join in." };
/** Trips drop off once they start. */
export const revalidate = 3600;

export default function OrganisationsPage() {
  const visits = upcomingVisits(new Date().toISOString().slice(0, 10));
  return (
    <div className="orgs">
      <CommunityTabs on="organisations" />
      <h1>Follow a team, or go and join one</h1>
      {visits.length > 0 && (
        <section className="visits">
          {visits.map((v) => (
            <VisitCard key={v.url} visit={v} />
          ))}
        </section>
      )}
      <div className="orgs-main">
        <section>
          <h2>Teams</h2>
          <ul className="org-list">
            {STORIES.map((story) => (
              <li key={story.id}>
                {/* eslint-disable-next-line @next/next/no-img-element */}
                <img src={`/sat/land/${story.id}.webp`} alt="" loading="lazy" width={72} height={72} />
                <Link href={`/organisations/${story.id}`}>
                  <b>{story.by}</b>
                  <span>{story.place}</span>
                </Link>
                <FollowButton id={story.id} name={story.by} />
              </li>
            ))}
          </ul>
          <p className="fine">These teams appear in our stories. None has confirmed its page yet.</p>
        </section>
        <section>
          <h2>What they did lately</h2>
          <TeamNewsList news={latestNews()} max={10} />
        </section>
      </div>
    </div>
  );
}
