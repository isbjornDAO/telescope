import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { ArrowUpRight } from "lucide-react";
import { buttonVariants } from "@/components/ui/button";
import { FollowButton } from "@/components/community/follow-button";
import { TeamTalk } from "@/components/community/community";
import { TeamMark } from "@/components/mark";
import { NotConfirmed, NotPublicYet, OrgTick } from "@/components/organisation/confirmed";
import { Landscape } from "@/components/organisation/landscape";
import { Organisation } from "@/components/organisation/organisation";
import { CommunityRow, Panel } from "@/components/profile/layout";
import { SocialLinks } from "@/components/social-links";
import { StoryNumber, StoryRow } from "@/components/stories/story-row";
import { CHECKED, shortDate, teamOf } from "@/lib/organisations";
import { publicTeams } from "@/lib/partner-list";
import { LANDSCAPE_KM, landDay, reliefOf, stretchOf } from "@/lib/places";
import { SIGHTINGS, sightingDate } from "@/lib/sightings";
import { findStory, storyBoard } from "@/lib/stories";
import { peopleOf, type TeamPeople } from "@/lib/team-people";

interface Props {
  params: { id: string };
}

// Never executed at build time: this page touches the database.
export const dynamic = "force-dynamic";

/** An organisation that is not public here has no page, and no title that says there is one. */
async function publicStory(id: string) {
  return (await publicTeams()).includes(id) ? findStory(id) : undefined;
}

export async function generateMetadata({ params }: Props): Promise<Metadata> {
  const story = await publicStory(params.id);
  return story ? { title: story.by, description: `${story.by} on Telescope: ${story.head}` } : {};
}

/** Who works on it: the project, its people, where else to find them, and what they are doing now. */
export default async function OrganisationPage({ params }: Props) {
  const story = await publicStory(params.id);
  if (!story) notFound();
  const place = SIGHTINGS[story.id].what;
  const relief = reliefOf(story.id);
  const stretch = stretchOf(relief);
  const { help, note, noteUrl, plan, socials, stats = [] } = teamOf(story.id);
  const team = peopleOf(story.id);

  return (
    <Organisation
      id={story.id}
      cover={<Landscape id={story.id} stretch={stretch} label={`${place}, a ${LANDSCAPE_KM} km square of land in 3D`} />}
      face={<TeamMark team={story} />}
      name={story.by}
      mark={<OrgTick id={story.id} size={20} />}
      line={`${story.cat === "From the ice" ? "Wildlife" : story.cat}, ${story.place}`}
      more={note && <p><a href={noteUrl} target="_blank" rel="noopener noreferrer">{note}</a></p>}
      links={<SocialLinks of={{ ...socials, website: story.site ?? story.url }} name={story.by} />}
      actions={
        <>
          {help && <a href={help} target="_blank" rel="noopener noreferrer" className={buttonVariants({ variant: "plain" })}>Help them</a>}
          <FollowButton id={story.id} name={story.by} />
        </>
      }
      side={
        <>
          {(team.people || team.peopleUrl || team.ledBy) && <Panel title="The team"><Team of={team} /></Panel>}
          <Panel title="Community"><CommunityRow name={storyBoard(story)} /></Panel>
          {story.by !== "Isbjorn" && (
            <Panel title="This page">
              <p className="fine">From their public pages, {shortDate(CHECKED)}. <NotConfirmed id={story.id} name={story.by} /> <NotPublicYet id={story.id} /></p>
            </Panel>
          )}
          <details className="profile-panel">
            <summary>About the land above</summary>
            <div>
              {place}, {LANDSCAPE_KM} km across, in the light it has right now.{" "}
              {relief > 0 && `Real heights, ${relief.toLocaleString("en-GB")} m from lowest to highest${stretch > 1 ? `, drawn ${stretch} times taller` : ""}. `}
              Photo {sightingDate({ ...SIGHTINGS[story.id], date: landDay(story.id) })}. Contains modified Copernicus Sentinel data.
            </div>
          </details>
        </>
      }
      tabs={[
        { id: "posts", label: "Posts", body: <TeamTalk team={story} /> },
        {
          id: "projects",
          label: "Projects",
          body: (
            <>
              <section className="profile-sheet org-work">
                <h2>What they work on</h2>
                <StoryRow story={story} plain />
                {stats.length > 0 && (
                  <div className="org-stats">
                    {stats.map((x) => <a key={x.unit} href={x.src} target="_blank" rel="noopener noreferrer"><StoryNumber story={x} /></a>)}
                  </div>
                )}
              </section>
              {plan && (
                <section className="profile-sheet org-work">
                  <h2>Where they are heading</h2>
                  {plan.items.length > 0 && (
                    <ol className="plan">
                      {plan.items.map((x) => <li key={x.what}><b>{x.by}</b> {x.what}</li>)}
                    </ol>
                  )}
                  <a href={plan.url} target="_blank" rel="noopener noreferrer" className={buttonVariants({ variant: "link" })}>
                    Read their own plan <ArrowUpRight aria-hidden="true" />
                  </a>
                </section>
              )}
            </>
          ),
        },
      ]}
    />
  );
}

/** The rest of a long list waits behind a tap. */
const FEW = 4;

function Team({ of: { people = [], peopleUrl, members, ledBy } }: { of: TeamPeople }) {
  return (
    <>
      {ledBy && <p>Led by <a href={ledBy.url} target="_blank" rel="noopener noreferrer">{ledBy.name}</a></p>}
      {people.length > 0 && <People list={people.slice(0, FEW)} />}
      {people.length > FEW && (
        <details>
          <summary>{people.length - FEW} more</summary>
          <People list={people.slice(FEW)} />
        </details>
      )}
      {members && <p className="fine">Made of {members.join(", ")}.</p>}
      {peopleUrl && (
        <a href={peopleUrl} target="_blank" rel="noopener noreferrer" className="fine">
          {people.length ? "Everyone, on their own page" : "See who works there"} <ArrowUpRight aria-hidden="true" />
        </a>
      )}
    </>
  );
}

const initials = (name: string) => name.split(" ").map((w) => w[0]).filter((_, i, all) => i === 0 || i === all.length - 1).join("");

const People = ({ list }: { list: { name: string; role: string }[] }) => (
  <ul className="team-list">
    {list.map(({ name, role }) => (
      <li key={name}>
        <i aria-hidden="true">{initials(name)}</i>
        <span><b>{name}</b> {role}</span>
      </li>
    ))}
  </ul>
);
