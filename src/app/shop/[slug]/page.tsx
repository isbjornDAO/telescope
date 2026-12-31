import { cache } from "react";
import type { Metadata } from "next";
import { cookies } from "next/headers";
import { notFound } from "next/navigation";
import { CollectionPage } from "@/components/shop/collection";
import { collectionAt } from "@/lib/collections/store";

// Never executed at build time: it touches the database.
export const dynamic = "force-dynamic";

interface Props { params: { slug: string } }

const find = cache((slug: string) => collectionAt(slug, { cookies: cookies() }));

export async function generateMetadata({ params }: Props): Promise<Metadata> {
  const c = await find(params.slug);
  if (!c) return {};
  const about = { title: c.name, description: c.line, images: c.cover };
  return { title: c.name, description: c.line, openGraph: about, twitter: { ...about, card: "summary_large_image" }, ...((c.example || c.status !== "shown") && { robots: { index: false } }) };
}

export default async function CollectionAddress({ params }: Props) {
  const collection = await find(params.slug);
  if (!collection) notFound();
  return <CollectionPage collection={collection} />;
}
