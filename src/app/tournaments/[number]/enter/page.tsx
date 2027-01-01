"use client";

import { useState, type FormEvent } from "react";
import Link from "next/link";
import { notFound, useParams, useRouter } from "next/navigation";
import { ArrowLeft } from "lucide-react";
import { Button, buttonVariants } from "@/components/ui/button";
import { Pick } from "@/components/pick";
import { ErrorBlock } from "@/components/world/primitives";
import { WorldGate } from "@/components/world/world-gate";
import { useDraft } from "@/hooks/use-draft";
import { useWorldMutation, useWorldQuery, worldFetch, WorldApiError } from "@/hooks/use-world";

const TRACKS = ["GTM", "LOCAL_SYSTEMS", "RESEARCH_PAPERS"] as const;
type Track = (typeof TRACKS)[number];
const NAMES: Record<Track, string> = { GTM: "A tool we built", LOCAL_SYSTEMS: "A plan for a community", RESEARCH_PAPERS: "A paper" };
const HOW: Record<Track, string> = {
  GTM: "It has to work, on any platform. The community votes.",
  LOCAL_SYSTEMS: "An idea worked out on paper, no code needed. A named panel judges it.",
  RESEARCH_PAPERS: "Reviewers read it without your name on it.",
};
const PLACES = ["Web", "Mobile", "Hardware", "Other"] as const;
const PLACE_NAMES: Record<(typeof PLACES)[number], string> = { Web: "On the web", Mobile: "On a phone", Hardware: "Out in the field", Other: "Somewhere else" };

export default function EnterPage() {
  const router = useRouter();
  const { number } = useParams();
  const [track, setTrack] = useState<Track>("GTM");
  const [place, setPlace] = useState<(typeof PLACES)[number]>("Web");
  const [body, setBody] = useDraft(`entry:${number}:${track}`);
  // Ask first, so nobody fills in a form that cannot be sent.
  const season = useWorldQuery<{ phase: string }>(["season", number], `/api/world/seasons/${number}`);
  if (season.error instanceof WorldApiError && [404, 422].includes(season.error.status)) notFound();

  const enter = useWorldMutation(async (entry: Record<string, unknown>) => {
    const { id } = await worldFetch<{ id: string }>("/api/world/entries", { method: "POST", body: entry });
    setBody("");
    router.push(`/entries/${id}`);
  });
  const submit = (e: FormEvent<HTMLFormElement>) => {
    e.preventDefault();
    const form = new FormData(e.currentTarget);
    const text = (name: string) => String(form.get(name) ?? "").trim() || undefined;
    enter.mutate({ tournament: track, title: text("title"), summary: text("summary"), url: text("url"), body: body || undefined, deployedOn: track === "GTM" ? place : undefined });
  };

  return (
    <div>
      <Link href={`/tournaments/${number}`} className="talk-back"><ArrowLeft aria-hidden /> Back to the season</Link>
      <h1 className="page-title mt-3">Enter the tournament</h1>
      {season.isLoading && <i className="waiting" aria-label="Loading" />}
      {season.error && <ErrorBlock error={season.error} />}
      {season.data && season.data.phase !== "building" && (
        <div className="nothing mt-4">
          <p>Entries for this one are closed.</p>
          <Link href={`/tournaments/${number}`} className={buttonVariants()}>See how it went</Link>
        </div>
      )}
      {season.data?.phase === "building" && <WorldGate message="Sign in to enter.">
        <form className="form" onSubmit={submit}>
          <label className="form-wide">
            What are you entering?
            <Pick value={track} options={TRACKS} names={NAMES} onPick={setTrack} />
            <small>{HOW[track]}</small>
          </label>
          <label className="form-wide">Name<input name="title" required minLength={3} maxLength={120} /></label>
          <label className="form-wide">What does it do, and for whom?<textarea name="summary" required minLength={10} rows={2} /></label>
          {track === "GTM" ? (
            <>
              <label>Where can people try it?<input name="url" type="url" required placeholder="https://" /></label>
              <label>Where does it run?<Pick value={place} options={PLACES} names={PLACE_NAMES} onPick={setPlace} /></label>
            </>
          ) : (
            <label className="form-wide">{track === "LOCAL_SYSTEMS" ? "The plan" : "The paper"}<textarea value={body} onChange={(e) => setBody(e.target.value)} required rows={12} /></label>
          )}
          {enter.isError && <p role="alert" className="said-error form-wide">{(enter.error as Error).message || "That did not send. Try again."}</p>}
          <Button type="submit" disabled={enter.isPending}>{enter.isPending ? "Entering…" : "Enter"}</Button>
          <p className="fine self-center">You can change it until entries close.</p>
        </form>
      </WorldGate>}
    </div>
  );
}
