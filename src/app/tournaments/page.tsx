"use client";

import Link from "next/link";
import { BuildPageShell } from "@/components/build/build-page-shell";
import { PhotoPanel } from "@/components/photo-panel";
import { useWorldQuery } from "@/hooks/use-world";
import { shortDate } from "@/lib/organisations";

interface Season {
  number: number;
  name: string;
  theme: string;
  startsAt: string;
  phase: string;
  week: number;
  entries: number;
  poolAmount?: number;
  victor: { title: string; crew: { name: string } | null } | null;
}
interface Journey { name: string; story: string; howItMaps: string }

const STEPS = [
  { name: "Write", text: "A question opens. The best paper answers it.", href: "/research", link: "Go to Research" },
  { name: "Plan", text: "That paper becomes a plan a community could use. A panel picks the strongest." },
  { name: "Build", text: "Teams ship a working tool from it. The community votes, round by round, until one is left." },
];

export default function TournamentsPage() {
  const { data, isPending, isError, refetch } = useWorldQuery<Season[]>(["seasons"], "/api/world/seasons");
  const { data: journeys } = useWorldQuery<Journey[]>(["conservation"], "/api/world/conservation");
  const live = data?.find((s) => s.phase === "building" || s.phase === "voting");
  const past = (data ?? []).filter((s) => s !== live && s.victor);
  const journey = journeys?.[0];

  return (
    <BuildPageShell title="Tournaments" description="Teams build climate tools against each other. The community picks the winner.">
      {isPending && <i className="waiting" aria-label="Loading the season" />}
      {isError && (
        <div className="nothing">
          <p>The season did not load.</p>
          <button type="button" className="retro-btn retro-btn-gray" onClick={() => refetch()}>Try again</button>
        </div>
      )}

      {live && (
        <section className="feature">
          <p>{live.name}, {live.phase === "voting" ? "voting now" : `week ${Math.max(live.week, 0)} of 6`}</p>
          <h2>{live.theme}</h2>
          <dl>
            {!!live.poolAmount && <div><dt>Prize</dt><dd>${live.poolAmount.toLocaleString("en-GB")}</dd></div>}
            <div><dt>Teams in</dt><dd>{live.entries}</dd></div>
          </dl>
          <Link href={`/tournaments/${live.number}`} className="sun-button">{live.phase === "voting" ? "Vote" : "Take part"}</Link>
        </section>
      )}
      {data && !live && (
        <PhotoPanel photo="map">
          <h2>The next season is not set yet</h2>
          <p>What should teams build for? Say it in Community, and it can become the theme.</p>
          <Link href="/community?board=tech" className="sun-button">Suggest a theme</Link>
        </PhotoPanel>
      )}

      <section className="steps" aria-labelledby="steps">
        <h2 id="steps">How a season runs</h2>
        <ol>
          {STEPS.map((s) => (
            <li key={s.name}>
              <b>{s.name}</b>
              <p>{s.text}</p>
              {s.href && <Link href={s.href} className="more-link">{s.link}</Link>}
            </li>
          ))}
        </ol>
      </section>

      <section className="lines">
        <h2>{journey?.name ?? "Where it leads"}</h2>
        <p>{journey ? `${journey.story} ${journey.howItMaps}` : "Winners go north, on a trip with the people looking after the Arctic."}</p>
      </section>

      {past.length > 0 && (
        <section className="lines">
          <h2>Winners so far</h2>
          <ul>
            {past.map((s) => (
              <li key={s.number}>
                <Link href={`/tournaments/${s.number}`}><b>{s.victor!.title}</b></Link>
                <span>{s.victor!.crew && `${s.victor!.crew.name}, `}{s.theme}, {shortDate(s.startsAt.slice(0, 10))}</span>
              </li>
            ))}
          </ul>
        </section>
      )}
    </BuildPageShell>
  );
}
