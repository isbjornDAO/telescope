"use client";

import { useState } from "react";
import { useRouter, useSearchParams } from "next/navigation";
import { Button } from "@/components/ui/button";
import { BuildPageShell } from "@/components/build/build-page-shell";
import { Climb } from "@/components/tournament/climb";
import { EntryCard } from "@/components/tournament/entry-card";
import { EnterWindow, HelpWindow, UpdateWindow } from "@/components/tournament/forms";
import { HowItWorks, ImpactGuide } from "@/components/tournament/impact-guide";
import { useEntries } from "@/hooks/use-entries";
import { useActor } from "@/hooks/use-forum";
import { toast } from "@/hooks/use-toast";
import { worldFetch } from "@/hooks/use-world";
import { stageOf, TOURNAMENT as T, type EntryView } from "@/lib/impact";
import { shortDate } from "@/lib/organisations";
import { HELP, TOURNAMENT_HELP, type Help } from "@/lib/tournament-signups";

const WHEN = {
  open: T.starts ? `Starts ${shortDate(T.starts.slice(0, 10))}. Enter now.` : "Entries are open. The start date comes next.",
  running: `Running until ${shortDate((T.ends ?? "").slice(0, 10) || "2000-01-01")}.`,
  over: "It has ended. See what changed.",
};

export default function TournamentsPage() {
  const router = useRouter();
  const wanted = useSearchParams().get("enter");
  const { address, me, ready } = useActor();
  const { entries, vote, refetch } = useEntries();
  const [entering, setEntering] = useState(false);
  const [updating, setUpdating] = useState<EntryView | null>(null);
  const [help, setHelp] = useState<Help | null>(null);
  const stage = stageOf(T);
  const mine = (e: EntryView) => Boolean(address && e.owner.address.toLowerCase() === address.toLowerCase());
  const done = () => {
    setEntering(false);
    setUpdating(null);
    if (wanted) router.replace("/tournaments", { scroll: false });
    void refetch();
  };
  const act = async (path: string, method: string, body?: object) => {
    try {
      if (!(await ready())) return;
      await worldFetch(`/api/impact/${path}`, { method, body });
      await refetch();
    } catch (e) {
      toast({ title: e instanceof Error ? e.message : "That did not go through. Try again.", variant: "destructive" });
    }
  };
  const inIt = entries.filter((e) => e.check === "in").length;
  const votesFor = (id: string) => vote?.result?.find((r) => r.id === id)?.votes;
  const enter = stage === "over" ? undefined : () => setEntering(true);

  return (
    <BuildPageShell title="Tournaments">
      <section className="race">
        <div className="race-words">
          <h2>For projects already making a difference</h2>
          <p>Show a real result to get in. Grow it for {T.weeks} weeks. Then the project people love most wins.</p>
          {enter && <Button type="button"  onClick={enter}>Enter your project</Button>}
          <p className="race-when">{WHEN[stage]}</p>
        </div>
        <Climb tournament={T} entries={entries} onEnter={enter} />
      </section>

      <HowItWorks />

      {entries.length > 0 && (
        <section className="entries" aria-labelledby="entries">
          <h2 id="entries">{stage === "over" ? "How it ended" : "Vote for your favourite"}</h2>
          <p>
            {inIt === 1 ? "1 project is in" : `${inIt} projects are in`}
            {vote && `, ${vote.votes === 1 ? "1 vote so far" : `${vote.votes} votes so far`}`}.{stage !== "over" && " You have one vote, and you can move it until the end. Who is ahead stays secret until then."}
          </p>
          <div>
            {[...entries].sort((a, b) => (votesFor(b.id) ?? 0) - (votesFor(a.id) ?? 0)).map((e) => (
              <EntryCard
                key={e.id}
                entry={e}
                onVote={vote && stage !== "over" && e.check === "in" && !mine(e) ? () => void act("vote", "POST", { entryId: e.id }) : undefined}
                voted={vote?.mine === e.id}
                votes={votesFor(e.id)}
                won={Boolean(vote?.result?.[0]?.votes) && votesFor(e.id) === vote!.result![0].votes}
                onCheck={me?.isAdmin && e.check !== "in" ? (check, note) => void act(e.id, "PATCH", { check, note }) : undefined}
                onUpdate={mine(e) && stage === "running" && e.check === "in" ? () => setUpdating(e) : undefined}
                onWithdraw={mine(e) && stage !== "over" ? () => void act(e.id, "DELETE") : undefined}
              />
            ))}
          </div>
        </section>
      )}

      <ImpactGuide />
      <section className="help-out" aria-labelledby="help">
        <h2 id="help">No project? You can still be part of it</h2>
        <div>
          {TOURNAMENT_HELP.map((k) => (
            <Button key={k} type="button" variant="plain" onClick={() => setHelp(k)}>{HELP[k]}</Button>
          ))}
        </div>
      </section>

      {(entering || (wanted && enter)) && <EnterWindow projectId={wanted} entered={entries.filter((e) => e.check === "in").map((e) => e.project.id)} onClose={done} onDone={done} />}
      {updating && <UpdateWindow entry={updating} onClose={() => setUpdating(null)} onDone={done} />}
      {help && <HelpWindow kind={help} onClose={() => setHelp(null)} />}
    </BuildPageShell>
  );
}
