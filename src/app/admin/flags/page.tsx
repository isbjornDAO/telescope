"use client";

import Link from "next/link";
import { AdminWrapper } from "@/components/admin/AdminWrapper";
import { PostMedia } from "@/components/forum/post-media";
import { Words } from "@/components/community/words";
import { useWorldMutation, useWorldQuery, worldFetch } from "@/hooks/use-world";
import { ago } from "@/lib/ago";

type Waiting = { id: string; flags: number } & ({ closed: true } | { closed?: undefined; threadId: string; comment: string; imageHash: string | null; createdAt: string });

const times = (n: number) => (n === 1 ? "once" : `${n} times`);

/** Posts people asked a moderator to look at. The API checks who is asking; this page only shows what it sends. */
export default function FlagsPage() {
  return (
    <AdminWrapper>
      <h1 className="page-title">Flagged posts</h1>
      <Flags />
    </AdminWrapper>
  );
}

function Flags() {
  const { data, isLoading, isError } = useWorldQuery<{ waiting: Waiting[] }>(["flags"], "/api/forum/flags");
  const settle = useWorldMutation((verdict: { postId: string; keep: boolean }) => worldFetch("/api/forum/flags", { method: "PATCH", body: verdict }), [["world", "flags"]]);
  if (isLoading) return <p className="mt-6">Loading</p>;
  if (isError) return <p className="mt-6">The list did not load. Sign in with an admin account and try again.</p>;
  if (!data?.waiting.length) return <p className="mt-6">Nothing is waiting.</p>;
  return (
    <ul className="mt-6 grid gap-4">
      {data.waiting.map((p) => p.closed ? (
        <li key={p.id} className="retro-box p-5">
          <p>A post in a closed conversation, flagged {times(p.flags)}. A moderator who can read it has to decide.</p>
        </li>
      ) : (
        <li key={p.id} className="retro-box p-5">
          <p className="fine">
            Flagged {times(p.flags)}. Posted {ago(p.createdAt)}. <Link href={`/forum/thread/${p.threadId}`} className="underline">See it in place</Link>
          </p>
          <Words whole>{p.comment}</Words>
          {p.imageHash && <PostMedia src={p.imageHash} alt="Added to this post" className="said-picture" />}
          <p className="mt-4 flex gap-3">
            <button type="button" className="follow" disabled={settle.isPending} onClick={() => settle.mutate({ postId: p.id, keep: true })}>
              Leave it up
            </button>
            <button type="button" className="follow" disabled={settle.isPending} onClick={() => settle.mutate({ postId: p.id, keep: false })}>
              Take it down
            </button>
          </p>
        </li>
      ))}
    </ul>
  );
}
