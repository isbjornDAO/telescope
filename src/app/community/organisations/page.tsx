import type { Metadata } from "next";
import { Suspense } from "react";
import { Frame } from "@/components/community/community";
import { ByProject } from "@/components/stories/by-project";
import { STORIES } from "@/lib/stories";

export const metadata: Metadata = { title: "Organisations", description: "The teams behind the stories: what they are doing, and how to join in." };

export default function OrganisationsPage() {
  return (
    <Suspense>
      <Frame>
        <h1 className="talk-title">Organisations</h1>
        <ul className="org-list">
          {STORIES.map((story) => (
            <li key={story.id}>
              <ByProject story={story} big />
              <p>{story.head}</p>
            </li>
          ))}
        </ul>
        <p className="fine">These teams appear in our stories. None has confirmed its page yet.</p>
      </Frame>
    </Suspense>
  );
}
