import type { Metadata } from "next";
import { Link } from "next-view-transitions";
import { notFound } from "next/navigation";
import { ArrowUpRight } from "lucide-react";
import { buttonVariants } from "@/components/ui/button";
import { FollowButton } from "@/components/community/follow-button";
import { TeamTalk } from "@/components/community/community";
import { TeamMark } from "@/components/mark";
import { NotConfirmed, OrgTick } from "@/components/organisation/confirmed";
import { Landscape } from "@/components/organisation/landscape";
import { SocialLinks } from "@/components/social-links";
import { StoryNumber, StoryRow } from "@/components/stories/story-row";
import { CHECKED, shortDate, teamOf } from "@/lib/organisations";
import { LANDSCAPE_KM, landDay, reliefOf, stretchOf } from "@/lib/places";
import { SIGHTINGS, sightingDate } from "@/lib/sightings";
import { STORIES, findStory } from "@/lib/stories";
import { peopleOf } from "@/lib/team-people";

interface Props {
  params: { id: string };
}

export const dynamicParams = false;
export function generateStaticParams() {
  return STORIES.map(({ id }) => ({ id }));
}

export function generateMetadata({ params }: Props): Metadata {
  const story = findStory(params.id);
  return story ? { title: story.by, description: `${story.by} on Telescope: ${story.head}` } : {};
}

/** Who works on it: the project, its people, where else to find them, and what they are doing now. */
export default function OrganisationPage({ params }: Props) {
  const story = findStory(params.id);
  if (!story) notFound();
  const place = SIGHTINGS[story.id].what;
  const relief = reliefOf(story.id);
  const stretch = stretchOf(relief);
  const site = story.site ?? story.url;
  const { help, note, noteUrl, plan, socials, stats = [] } = teamOf(story.id);
  const { people = [], peopleUrl, members, ledBy } = peopleOf(story.id);

  return (
    <article className="org">
      <div className="org-top">
        <Landscape id={story.id} stretch={stretch} label={`${place}, a ${LANDSCAPE_KM} km square of land in 3D`} />
      </div>
      <header className="org-head">
        <TeamMark team={story} />
        <div>
          <h1 className="ticked">{story.by} <OrgTick id={story.id} size={26} /></h1>
          <p>
            {story.cat === "From the ice" ? "Wildlife" : story.cat}, {story.place}
          </p>
        </div>
        <div className="org-tools">
          <FollowButton id={story.id} name={story.by} />
          {site && (
            <a href={site} target="_blank" rel="noopener noreferrer" className={buttonVariants({ variant: "plain" })}>
              Website
            </a>
          )}
          {help && (
            <a href={help} target="_blank" rel="noopener noreferrer" className={buttonVariants({ variant: "plain" })}>
              Help them
            </a>
          )}
        </div>
        <SocialLinks of={socials} name={story.by} />
      </header>
      {note && (
        <p className="org-news-note">
          <a href={noteUrl} target="_blank" rel="noopener noreferrer">
            {note}
          </a>
        </p>
      )}

      <div className="org-both">
          <section aria-labelledby="work" className="org-work">
            <h2 id="work">What they work on</h2>
            <StoryRow story={story} plain />
            {stats.length > 0 && (
              <div className="org-stats">
                {stats.map((x) => (
                  <a key={x.unit} href={x.src} target="_blank" rel="noopener noreferrer">
                    <StoryNumber story={x} />
                  </a>
                ))}
              </div>
            )}
          </section>
        <aside>
          {(people.length > 0 || peopleUrl || ledBy) && (
            <section aria-labelledby="team">
              <h2 id="team">The team</h2>
              {ledBy && (
                <p>
                  Led by <a href={ledBy.url} target="_blank" rel="noopener noreferrer" className={buttonVariants({ variant: "link" })}>{ledBy.name}</a>
                </p>
              )}
              {people.length > 0 && (
                <ul className="team-list">
                  {people.map(({ name, role }) => (
                    <li key={name}>
                      <i aria-hidden="true">{name.split(" ").map((w) => w[0]).filter((_, i, all) => i === 0 || i === all.length - 1).join("")}</i>
                      <span>
                        <b>{name}</b> {role}
                      </span>
                    </li>
                  ))}
                </ul>
              )}
              {members && <p className="fine">Made of {members.join(", ")}.</p>}
              {peopleUrl && (
                <a href={peopleUrl} target="_blank" rel="noopener noreferrer" className={buttonVariants({ variant: "link" })}>
                  {people.length ? "Everyone, on their own page" : "See who works there"} <ArrowUpRight aria-hidden="true" />
                </a>
              )}
            </section>
          )}
          {plan && (
            <section aria-labelledby="plan">
              <h2 id="plan">Where they are heading</h2>
              {plan.items.length > 0 && (
                <ol className="plan">
                  {plan.items.map((x) => (
                    <li key={x.what}>
                      <b>{x.by}</b> {x.what}
                    </li>
                  ))}
                </ol>
              )}
              <a href={plan.url} target="_blank" rel="noopener noreferrer" className={buttonVariants({ variant: "link" })}>
                Read their own plan <ArrowUpRight aria-hidden="true" />
              </a>
            </section>
          )}
          <div className="fine">
            {story.by !== "Isbjorn" && <p>From their public pages, {shortDate(CHECKED)}. <NotConfirmed id={story.id} name={story.by} /></p>}
            <details>
              <summary>About the land above</summary>
              {place}, {LANDSCAPE_KM} km across, in the light it has right now.{" "}
              {relief > 0 && `Real heights, ${relief.toLocaleString("en-GB")} m from lowest to highest${stretch > 1 ? `, drawn ${stretch} times taller` : ""}. `}
              Photo {sightingDate({ ...SIGHTINGS[story.id], date: landDay(story.id) })}. Contains modified Copernicus Sentinel data.
            </details>
          </div>
        </aside>
        <TeamTalk team={story} />
      </div>
    </article>
  );
}
