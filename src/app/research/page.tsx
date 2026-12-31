"use client";

import { useState } from "react";
import { Lock } from "lucide-react";
import { Button } from "@/components/ui/button";
import { BuildPageShell } from "@/components/build/build-page-shell";
import { HelpWindow } from "@/components/tournament/forms";

/** Not open yet. The research bounties that used to be here are kept in archive/pages. */
export default function ResearchPage() {
  const [asking, setAsking] = useState(false);
  return (
    <BuildPageShell title="Research">
      <section className="locked">
        <span className="mark"><Lock aria-hidden="true" /> Not open yet</span>
        <h2>Official organisations will ask for your help and ideas here</h2>
        <p>Work for one? <Button type="button" variant="plain" onClick={() => setAsking(true)}>Tell us what you need</Button></p>
      </section>
      {asking && <HelpWindow kind="RESEARCH" onClose={() => setAsking(false)} />}
    </BuildPageShell>
  );
}
