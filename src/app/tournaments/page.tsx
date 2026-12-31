"use client";

import { useState, type ReactNode } from "react";
import Link from "next/link";
import { useRouter, useSearchParams } from "next/navigation";
import { Clock } from "lucide-react";
import { Button, buttonVariants } from "@/components/ui/button";
import { BuildPageShell } from "@/components/build/build-page-shell";
import { Climb } from "@/components/tournament/climb";
import { EntryCard } from "@/components/tournament/entry-card";
import { EnterWindow, HelpWindow, UpdateWindow } from "@/components/tournament/forms";
import { HowItWorks, ImpactGuide } from "@/components/tournament/impact-guide";
import { useEntries } from "@/hooks/use-entries";
import { useActor } from "@/hooks/use-forum";
import { toast } from "@/hooks/use-toast";
import { worldFetch } from "@/hooks/use-world";
import { dayOf, opensIn, stageOf, TOURNAMENT as T, weekOf, type EntryView, type Stage } from "@/lib/impact";
import { HELP, TOURNAMENT_HELP, type Help } from "@/lib/tournament-signups";

const WHEN: Record<Stage, () => string> = {
  soon: () => opensIn(T.opens),
  open: () => (T.starts ? `Starts ${dayOf(T.starts)}` : "Entries are open"),
  running: () => `Week ${weekOf(T)} of ${T.weeks}`,
  over: () => `Ended ${dayOf(T.ends!)}`,
};

/** The same words in every stage. Only the button and the clock change. */
function Words({ stage, children }: { stage: Stage; children?: ReactNode }) {
  return (
    <>
      <h2>{T.weeks} weeks to the top</h2>
      <p>For projects already making a difference.</p>
      <div>
        {children}
        <p><Clock aria-hidden="true" /> {WHEN[stage]()}</p>
      </div>
    </>
  );
}

/** Closed: nothing to enter and nobody to vote for yet, only what to get ready. */
function Soon() {
  const add = "/projects?add=1";
  return (
    <>
      <Climb tournament={T} entries={[]} you={<Link href={add} aria-label="You? Add your project" className={buttonVariants({ size: "sm" })}>You?</Link>}>
        <Words stage="soon"><Link href={add} className={buttonVariants()}>Add your project</Link></Words>
      </Climb>
      <HowItWorks />
    </>
  );
}

function Live({ stage, wanted }: { stage: Exclude<Stage, "soon">; wanted: string | null }) {
  const router = useRouter();
  const { address, me, ready } = useActor();
  const { entries, vote, refetch, isError } = useEntries();
  const [entering, setEntering] = useState(false);
  const [updating, setUpdating] = useState<EntryView | null>(null);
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
  const votesFor = (id: string) => vote?.result?.find((r) => r.id === id)?.votes;
  // The result comes with the most votes first.
  const won = (id: string) => Boolean(vote?.result?.[0]?.votes) && votesFor(id) === vote!.result![0].votes;
  const enter = stage === "over" ? undefined : () => setEntering(true);

  return (
    <>
      <Climb tournament={T} entries={entries} won={won} you={enter && <Button type="button" size="sm" aria-label="You? Enter your project" onClick={enter}>You?</Button>}>
        <Words stage={stage}>{enter && <Button type="button" onClick={enter}>Enter your project</Button>}</Words>
      </Climb>

      {isError && <p className="entries fine">The projects did not load. <Button type="button" variant="link" onClick={() => void refetch()}>Try again</Button></p>}
      {entries.length > 0 && (
        <section className="entries" aria-labelledby="entries">
          <header>
            <h2 id="entries">{stage === "over" ? "How it ended" : "Vote for your favourite"}</h2>
            {vote && <span className="mark">{vote.votes === 1 ? "1 vote" : `${vote.votes} votes`}</span>}
          </header>
          {stage !== "over" && <p>One vote each. You can move it until the end, when everybody sees the count.</p>}
          <div>
            {[...entries].sort((a, b) => (votesFor(b.id) ?? 0) - (votesFor(a.id) ?? 0)).map((e) => (
              <EntryCard
                key={e.id}
                entry={e}
                onVote={vote && stage !== "over" && e.check === "in" && !mine(e) ? () => void act("vote", "POST", { entryId: e.id }) : undefined}
                voted={vote?.mine === e.id}
                votes={votesFor(e.id)}
                won={won(e.id)}
                onCheck={me?.isAdmin && e.check !== "in" ? (check, note) => void act(e.id, "PATCH", { check, note }) : undefined}
                onUpdate={mine(e) && stage === "running" && e.check === "in" ? () => setUpdating(e) : undefined}
                onWithdraw={mine(e) && stage !== "over" ? () => void act(e.id, "DELETE") : undefined}
              />
            ))}
          </div>
        </section>
      )}
      {enter && <HowItWorks />}

      {(entering || (wanted && enter)) && <EnterWindow projectId={wanted} entered={entries.filter((e) => e.check === "in").map((e) => e.project.id)} onClose={done} onDone={done} />}
      {updating && <UpdateWindow entry={updating} onClose={() => setUpdating(null)} onDone={done} />}
    </>
  );
}

function HelpOut() {
  const [help, setHelp] = useState<Help | null>(null);
  return (
    <section className="help-out" aria-labelledby="help">
      <h2 id="help">No project? Help out</h2>
      <div>
        {TOURNAMENT_HELP.map((k) => (
          <Button key={k} type="button" variant="plain" onClick={() => setHelp(k)}>{HELP[k]}</Button>
        ))}
      </div>
      {help && <HelpWindow kind={help} onClose={() => setHelp(null)} />}
    </section>
  );
}

/** Reading the address makes the browser draw the page, so the days always count from today and not from when the site was built. */
function Dated() {
  const wanted = useSearchParams().get("enter");
  const stage = stageOf(T);
  return stage === "soon" ? <Soon /> : <Live stage={stage} wanted={wanted} />;
}

export default function TournamentsPage() {
  return (
    <BuildPageShell title="Tournaments">
      {T.opens ? <Dated /> : <Soon />}
      <ImpactGuide />
      <HelpOut />
    </BuildPageShell>
  );
}
