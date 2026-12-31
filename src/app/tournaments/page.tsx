"use client";

import { useState } from "react";
import { useRouter, useSearchParams } from "next/navigation";
import { useAccount } from "wagmi";
import { BuildPageShell } from "@/components/build/build-page-shell";
import { Climb } from "@/components/tournament/climb";
import { EntryCard } from "@/components/tournament/entry-card";
import { EnterWindow, HelpWindow, UpdateWindow } from "@/components/tournament/forms";
import { ImpactGuide, Judging } from "@/components/tournament/impact-guide";
import { useEntries } from "@/hooks/use-entries";
import { worldFetch } from "@/hooks/use-world";
import { stageOf, TOURNAMENT as T, type EntryView } from "@/lib/impact";
import { shortDate } from "@/lib/organisations";
import { HELP, TOURNAMENT_HELP, type Help } from "@/lib/tournament-signups";

const WHEN = {
  open: T.starts ? `Starts ${shortDate(T.starts.slice(0, 10))}. Sign up now.` : "Sign-ups are open. The start date comes next.",
  running: `Running until ${shortDate((T.ends ?? "").slice(0, 10) || "2000-01-01")}.`,
  over: "It has ended. See what changed.",
};

export default function TournamentsPage() {
  const router = useRouter();
  const wanted = useSearchParams().get("enter");
  const { address } = useAccount();
  const { entries, refetch } = useEntries();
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
  const enter = stage === "over" ? undefined : () => setEntering(true);

  return (
    <BuildPageShell title="Tournaments">
      <section className="race">
        <div className="race-words">
          <h2>Make the most good happen in {T.weeks} weeks</h2>
          <p>Enter a project. Pick one number, like kWh saved. The project that changes the most, with proof, wins.</p>
          {enter && <button type="button" className="sun-button" onClick={enter}>Enter your project</button>}
          <p className="race-when">{WHEN[stage]}</p>
        </div>
        <Climb tournament={T} entries={entries} onEnter={enter} />
      </section>

      {entries.length > 0 && (
        <section className="entries" aria-labelledby="entries">
          <h2 id="entries">{entries.length === 1 ? "1 project is in" : `${entries.length} projects are in`}</h2>
          <div>
            {entries.map((e) => (
              <EntryCard
                key={e.id}
                entry={e}
                onUpdate={mine(e) && stage === "running" ? () => setUpdating(e) : undefined}
                onWithdraw={mine(e) && stage !== "over" ? () => void worldFetch(`/api/impact/${e.id}`, { method: "DELETE" }).then(done) : undefined}
              />
            ))}
          </div>
        </section>
      )}

      <ImpactGuide />
      <Judging />
      <section className="help-out" aria-labelledby="help">
        <h2 id="help">No project? You can still be part of it</h2>
        <div>
          {TOURNAMENT_HELP.map((k) => (
            <button key={k} type="button" className="retro-btn retro-btn-gray" onClick={() => setHelp(k)}>{HELP[k]}</button>
          ))}
        </div>
      </section>

      {(entering || (wanted && enter)) && <EnterWindow projectId={wanted} entered={entries.map((e) => e.project.id)} onClose={done} onDone={done} />}
      {updating && <UpdateWindow entry={updating} onClose={() => setUpdating(null)} onDone={done} />}
      {help && <HelpWindow kind={help} onClose={() => setHelp(null)} />}
    </BuildPageShell>
  );
}
