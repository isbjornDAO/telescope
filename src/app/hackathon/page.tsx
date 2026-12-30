import type { Metadata } from "next";
import { HACKATHON, hackathonStage } from "@/lib/hackathon";
import { HackathonView } from "./hackathon-view";

export const metadata: Metadata = { title: HACKATHON.name, description: HACKATHON.tagline };
/** The stage depends on today's date. */
export const dynamic = "force-dynamic";

export default function HackathonPage() {
  return <HackathonView stage={hackathonStage(HACKATHON)} />;
}
