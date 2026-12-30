import type { Metadata } from "next";
import { OneThread } from "@/components/community/community";

export const metadata: Metadata = { title: "Conversation" };

export default function ThreadPage({ params }: { params: { threadId: string } }) {
  return <OneThread id={params.threadId} />;
}
