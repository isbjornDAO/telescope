import type { CSSProperties } from "react";
import { FileCheck, Scale, Trophy, Users, type LucideIcon } from "lucide-react";
import { lookOf } from "@/components/projects/topics";
import { IMPACT_ICONS } from "@/components/tournament/result";
import type { ClimateEvent } from "@/lib/climate-events";

const FACTS: { key: keyof ClimateEvent["facts"]; Icon: LucideIcon; name: string }[] = [
  { key: "who", Icon: Users, name: "Who" },
  { key: "entry", Icon: FileCheck, name: "You hand in" },
  { key: "judging", Icon: Scale, name: "How it is decided" },
  { key: "winners", Icon: Trophy, name: "Winners" },
];

/** The rules, in four lines. */
export function EventFacts({ event }: { event: ClimateEvent }) {
  return (
    <dl className="race-facts">
      {FACTS.map(({ key, Icon, name }) => (
        <div key={key}>
          <dt><Icon aria-hidden="true" /> {name}</dt>
          <dd>{event.facts[key]}</dd>
        </div>
      ))}
    </dl>
  );
}

/** Every way in, as one list to read down: what it asks, what you hand in, and the size of a good answer. */
export function Kinds({ event }: { event: ClimateEvent }) {
  const heads = event.example ? ["The brief", "You hand in", "You could build"] : ["What counts", "Your proof", "Made-up example"];
  return (
    <section className="kinds" aria-labelledby="kinds">
      <h2 id="kinds">{event.example ? "Pick a brief" : "Eight ways to count"}</h2>
      <table>
        <thead>
          <tr><th scope="col"><span className="sr-only">Kind</span></th>{heads.map((h) => <th key={h} scope="col">{h}</th>)}</tr>
        </thead>
        <tbody>
          {event.lanes.map((lane) => {
            const Icon = IMPACT_ICONS[lane.id] ?? lookOf(lane.id).Icon;
            return (
              <tr key={lane.id} style={{ "--tone": lane.tone } as CSSProperties}>
                <th scope="row"><Icon aria-hidden="true" /> {lane.name}</th>
                <td>{lane.brief}</td>
                <td data-head={heads[1]}>{lane.proof}</td>
                <td data-head={heads[2]}>{lane.example}</td>
              </tr>
            );
          })}
        </tbody>
      </table>
    </section>
  );
}
