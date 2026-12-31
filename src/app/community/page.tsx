import type { Metadata } from "next";
import { Suspense } from "react";
import { Community } from "@/components/community/community";

export const metadata: Metadata = { title: "Community", description: "Talk with people working on climate solutions, and about what the teams are doing." };

/** You land here and start talking. Composer first, no preamble. */
export default function CommunityPage() {
  return (
    <Suspense>
      <Community />
    </Suspense>
  );
}
