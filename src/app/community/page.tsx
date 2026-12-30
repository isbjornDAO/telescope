import type { Metadata } from "next";
import { CommunityTabs } from "@/components/community/community-tabs";
import { ForumOverview } from "@/components/forum-overview";

export const metadata: Metadata = { title: "Community", description: "Talk with people working on climate solutions." };

/** You land here and start talking. Composer first, no preamble. */
export default function CommunityPage() {
  return (
    <div className="relative z-10 mb-8 w-full">
      <CommunityTabs on="people" />
      <ForumOverview />
    </div>
  );
}
