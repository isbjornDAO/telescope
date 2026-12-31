import type { Metadata } from "next";
import { findNode } from "@/lib/world/queries";

// Reads the person's name, so it never runs at build time and never goes stale.
export const dynamic = "force-dynamic";

const isAddress = (s: string) => /^0x[0-9a-f]{40}$/i.test(s);

export async function generateMetadata({ params }: { params: { address: string } }): Promise<Metadata> {
  const key = decodeURIComponent(params.address);
  const typed = isAddress(key) ? `${key.slice(0, 6)}…${key.slice(-4)}` : key;
  // With no database the page still opens, under the name in its address.
  const person = await findNode(key).catch(() => undefined);
  if (person === null && !isAddress(key)) return { title: "No such person", robots: { index: false } };
  const title = person?.handle ?? person?.username ?? typed;
  const description = person?.bio || "What they say and make on Telescope.";
  return { title, description, openGraph: { title, description }, twitter: { card: "summary_large_image", title, description } };
}

export default function Layout({ children }: { children: React.ReactNode }) {
  return children;
}
