import type { Metadata } from "next";
import { Shop } from "@/components/shop/shop";
import { serverFeatures } from "@/env";
import { isPuppet, nameOf, pictureOf } from "@/lib/market/puppets";

/** A puppet that somebody shares shows its own picture. */
export function generateMetadata({ searchParams }: { searchParams: { puppet?: string } }): Metadata {
  const id = Number(searchParams.puppet);
  if (!isPuppet(id)) return { title: "Shop" };
  const about = { title: nameOf(id), description: "One of 1,000 puppets on a mission to the Arctic.", images: pictureOf(id) };
  return { title: about.title, description: about.description, openGraph: about, twitter: { ...about, card: "summary" } };
}

export default function ShopPage() {
  return <Shop open={serverFeatures().marketOpen} />;
}
