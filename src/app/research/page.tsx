"use client";

import { useState } from "react";
import { MessageCircleQuestion, Microscope, Sprout } from "lucide-react";
import { Button } from "@/components/ui/button";
import { BuildPageShell } from "@/components/build/build-page-shell";
import { HelpWindow } from "@/components/tournament/forms";

const STEPS = [
  { Icon: MessageCircleQuestion, name: "They ask", text: "A climate organisation says what it needs to know." },
  { Icon: Microscope, name: "You help", text: "Count, measure, map, translate or write. Each ask says how." },
  { Icon: Sprout, name: "It gets used", text: "They show what your work changed." },
];

/** Not open yet. The research bounties that used to be here are kept in archive/pages. */
export default function ResearchPage() {
  const [asking, setAsking] = useState(false);
  return (
    <BuildPageShell title="Research">
      <section className="soon">
        <h2>Coming soon: real questions from climate organisations</h2>
        <ol>
          {STEPS.map(({ Icon, name, text }) => (
            <li key={name}>
              <Icon aria-hidden="true" />
              <h3>{name}</h3>
              <p>{text}</p>
            </li>
          ))}
        </ol>
        <p>Do you work for one? <Button type="button"  onClick={() => setAsking(true)}>Tell us what you need</Button></p>
      </section>
      {asking && <HelpWindow kind="RESEARCH" onClose={() => setAsking(false)} />}
    </BuildPageShell>
  );
}
