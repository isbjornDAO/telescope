import type { Metadata } from "next";
import Link from "next/link";
import { Suspense } from "react";
import { Frame } from "@/components/community/community";
import { Recommended } from "@/components/community/recommended";
import { Stream } from "@/components/community/stream";
import { ByProject } from "@/components/stories/by-project";
import { publicTeams } from "@/lib/partner-list";
import { STORIES } from "@/lib/stories";

// Never executed at build time: this page touches the database.
export const dynamic = "force-dynamic";

export const metadata: Metadata = { title: "Official", description: "What the organisations behind the stories publish, in one place." };

/** What organisations publish. `?show=all` lists the organisations themselves. */
export default async function OfficialPage({ searchParams }: { searchParams: { show?: string } }) {
  const all = searchParams.show === "all";
  const shown = all ? await publicTeams() : [];
  return (
    <Suspense>
      <Frame>
        <header className="official-head">
          <h1 className="talk-title">{all ? "Organisations" : "Official"}</h1>
          <Link href={all ? "/community/organisations" : "/community/organisations?show=all"}>{all ? "Their posts" : "All organisations"}</Link>
        </header>
        {all ? (
          <>
            <ul className="org-list">
              {STORIES.filter((s) => shown.includes(s.id)).map((story) => (
                <li key={story.id}>
                  <ByProject story={story} big />
                  <p>{story.head}</p>
                </li>
              ))}
            </ul>
            <p className="fine">These teams appear in our stories. An organisation gets the dark tick once it confirms its page.</p>
          </>
        ) : (
          <>
            <Recommended />
            <Stream view="official" />
          </>
        )}
      </Frame>
    </Suspense>
  );
}
