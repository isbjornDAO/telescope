import type { Metadata } from "next";
import { Link } from "next-view-transitions";
import { notFound } from "next/navigation";
import { Landscape } from "@/components/organisation/landscape";
import { FollowButton } from "@/components/community/follow-button";
import { VisitCard } from "@/components/community/visit-card";
import { StoryPhoto } from "@/components/stories/story-photo";
import { StoryMeta, StoryNumber } from "@/components/stories/story-row";
import { CHECKED, shortDate, teamOf } from "@/lib/organisations";
import { LANDSCAPE_KM, landDay, reliefOf, stretchOf } from "@/lib/places";
import { SIGHTINGS, sightingDate } from "@/lib/sightings";
import { STORIES, findStory, storyBoard } from "@/lib/stories";

interface Props {
  params: { id: string };
}

export const dynamicParams = false;
/** Trips drop off once they start. */
export const revalidate = 3600;

export function generateStaticParams() {
  return STORIES.map(({ id }) => ({ id }));
}

export function generateMetadata({ params }: Props): Metadata {
  const story = findStory(params.id);
  return story ? { title: story.by, description: `${story.by} on Telescope: ${story.head}` } : {};
}

/** The people behind a story, on their own piece of land. */
export default function OrganisationPage({ params }: Props) {
  const story = findStory(params.id);
  if (!story) notFound();
  const place = SIGHTINGS[story.id].what;
  const relief = reliefOf(story.id);
  const stretch = stretchOf(relief);
  const site = story.site ?? story.url;
  const team = teamOf(story.id);
  const { visit, plan, news = [], stats = [] } = team;
  const tripOpen = visit && visit.from > new Date().toISOString().slice(0, 10);

  return (
    <article className="org">
      <div className="org-top">
        <Landscape id={story.id} stretch={stretch} label={`${place}, a ${LANDSCAPE_KM} km square of land in 3D`} />
        <header>
          <h1>{story.by}</h1>
          <p>{story.place}</p>
        </header>
      </div>
      <p className="org-note">
        {place}, {LANDSCAPE_KM} km across. Drag to turn it.{" "}
        {relief > 0 && `Real heights, ${relief.toLocaleString("en-GB")} m from lowest to highest${stretch > 1 ? `, drawn ${stretch} times taller` : ""}. `}
        Photo {sightingDate({ ...SIGHTINGS[story.id], date: landDay(story.id) })}. Contains modified Copernicus Sentinel data.
      </p>
      <div className="org-main">
        <div className="org-stats">
          <StoryNumber story={story} />
          {stats.map((x) => (
            <a key={x.unit} href={x.src} target="_blank" rel="noopener noreferrer" className="story-number">
              <b>{x.num}</b>
              <span>{x.unit}</span>
            </a>
          ))}
        </div>
        <div>
          <div className="story-actions">
            <FollowButton id={story.id} name={story.by} />
            {site && (
              <a href={site} target="_blank" rel="noopener noreferrer" className="sun-button">
                Visit {story.by}
              </a>
            )}
            <Link href={`/forum/${storyBoard(story)}`} className="retro-btn retro-btn-gray">
              Talk about their work
            </Link>
            {team.help && (
              <a href={team.help} target="_blank" rel="noopener noreferrer" className="retro-btn retro-btn-gray">
                Help them
              </a>
            )}
            {team.watch && (
              <a href={team.watch} target="_blank" rel="noopener noreferrer" className="retro-btn retro-btn-gray">
                Watch their videos
              </a>
            )}
          </div>
        </div>
      </div>
      {team.note && (
        <p className="org-news-note">
          <a href={team.noteUrl} target="_blank" rel="noopener noreferrer">
            {team.note}
          </a>
        </p>
      )}
      {tripOpen && (
        <div className="visits">
          <VisitCard visit={{ ...visit, story }} />
        </div>
      )}
      {(plan || news.length > 0) && (
        <div className="orgs-main">
          {plan && (
            <section>
              <h2>Where they are heading</h2>
              {plan.items.length > 0 && (
                <ol className="plan">
                  {plan.items.map((x) => (
                    <li key={x.what}>
                      <b>{x.by}</b> {x.what}
                    </li>
                  ))}
                </ol>
              )}
              <a href={plan.url} target="_blank" rel="noopener noreferrer" className="more-link">
                Read their own plan
              </a>
            </section>
          )}
          {news.length > 0 && (
            <section>
              <h2>What they did lately</h2>
              <ul className="team-news">
                {news.map((n) => (
                  <li key={n.url}>
                    <a href={n.url} target="_blank" rel="noopener noreferrer">
                      {n.title}
                    </a>
                    <span>{shortDate(n.date)}</span>
                  </li>
                ))}
              </ul>
            </section>
          )}
        </div>
      )}
      <Link href={`/stories/${story.id}`} className="org-story">
        <StoryPhoto story={story} sizes="(min-width: 760px) 520px, 100vw" grow />
        <span>
          <StoryMeta story={story} />
          <span className="story-title">{story.head}</span>
          <span className="text-muted-foreground">{story.dek}</span>
        </span>
      </Link>
      {story.by !== "Isbjorn" && <p className="fine">From their own public pages, checked {shortDate(CHECKED)}. {story.by} has not confirmed this page yet.</p>}
    </article>
  );
}
