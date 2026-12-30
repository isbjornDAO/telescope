import { HomeHero } from "@/components/home/hero";
import { StraightToCommunity } from "@/components/home/straight-to-community";

/** One screen: what Telescope is, and the Earth to explore. Signed-in people go straight to the conversation. */
export default function Home() {
  return (
    <>
      <StraightToCommunity />
      <HomeHero />
    </>
  );
}
