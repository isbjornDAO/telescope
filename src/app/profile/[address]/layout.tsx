import type { Metadata } from "next";
import type { ReactNode } from "react";
import { nameInLink } from "./name";

export function generateMetadata({ params }: { params: { address: string } }): Metadata {
  return { title: nameInLink(params.address), description: "What they say and make on Telescope." };
}

export default function Layout({ children }: { children: ReactNode }) {
  return children;
}
