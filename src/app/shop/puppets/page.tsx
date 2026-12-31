import type { Metadata } from "next";
import { Puppets } from "@/components/shop/puppets";
import { serverFeatures } from "@/env";
import { isPuppet, nameOf, pictureOf } from "@/lib/market/puppets";

const LINE = "1,000 puppets on a mission to the Arctic.";

/** A puppet that somebody shares shows its own picture. */
export function generateMetadata({ searchParams }: { searchParams: { puppet?: string } }): Metadata {
  const id = Number(searchParams.puppet);
  const about = isPuppet(id) ? { title: nameOf(id), description: "One of 1,000 puppets on a mission to the Arctic.", images: pictureOf(id) } : { title: "Puppets", description: LINE, images: "/shop/puppets.webp" };
  return { title: about.title, description: about.description, openGraph: about, twitter: { ...about, card: isPuppet(id) ? "summary" : "summary_large_image" } };
}

export default function PuppetsPage() {
  return <Puppets open={serverFeatures().marketOpen} />;
}
