import type { Metadata } from "next";
import { redirect } from "next/navigation";
import { Shop } from "@/components/shop/shop";
import { serverFeatures } from "@/env";

export const metadata: Metadata = { title: "Shop", description: "Puppets, and collections made by climate projects." };

export default function ShopPage({ searchParams }: { searchParams: { puppet?: string } }) {
  // Puppets had this address before they had a page of their own.
  if (searchParams.puppet) redirect(`/shop/puppets?puppet=${encodeURIComponent(searchParams.puppet)}`);
  // A collection is made of pictures: while there is nowhere to keep them, the shop does not offer to make one.
  return <Shop canCreate={serverFeatures().mediaStorage} />;
}
