import type { Metadata } from "next";
import { Create } from "@/components/shop/create";

export const metadata: Metadata = { title: "Create a collection", description: "For climate projects: put your pictures in the shop." };

export default function NewCollectionPage() {
  return <Create />;
}
