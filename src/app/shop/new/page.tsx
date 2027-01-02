import type { Metadata } from "next";
import { redirect } from "next/navigation";
import { Create } from "@/components/shop/create";
import { serverFeatures } from "@/env";

export const metadata: Metadata = { title: "Create a collection", description: "For climate projects: put your pictures in the shop." };

// Asked each time, so the page opens the moment the storage keys are there.
export const dynamic = "force-dynamic";

export default function NewCollectionPage() {
  // Without storage the form could be filled in and never sent: back to the shop instead.
  if (!serverFeatures().mediaStorage) redirect("/shop");
  return <Create />;
}
