"use client";

import { useId, type CSSProperties } from "react";
import { Annoyed, ArrowDown, ArrowUp, Frown, Laugh, Meh, Smile } from "lucide-react";
import { useQuery, useQueryClient } from "@tanstack/react-query";
import { useActor } from "@/hooks/use-forum";
import { toast } from "@/hooks/use-toast";
import { worldFetch } from "@/hooks/use-world";
import { FEELS, VITALS, feelOf, pulseDay, withMine, type PulseView } from "@/lib/pulse";

const FACES = [Frown, Annoyed, Meh, Smile, Laugh];
const KEY = ["pulse"];

function usePulse() {
  const { address, ready } = useActor();
  const qc = useQueryClient();
  const key = [...KEY, address ?? null];
  const { data } = useQuery({ queryKey: key, queryFn: () => worldFetch<PulseView>("/api/pulse"), staleTime: 60_000, refetchInterval: 5 * 60_000, retry: false });
  const give = async (feel: number) => {
    // An example is not saved. It still moves, so you can feel how it works.
    if (data?.example) return qc.setQueryData(key, withMine(data, feel));
    try {
      if (!(await ready())) return;
      await worldFetch<PulseView>("/api/pulse", { method: "POST", body: { feel } });
      await qc.invalidateQueries({ queryKey: KEY });
    } catch (e) {
      toast({ title: e instanceof Error ? e.message : "That did not go through.", variant: "destructive" });
    }
  };
  return { pulse: data, give };
}

/** How people feel about the climate today, and four numbers on how it is really doing. */
export function Pulse() {
  const title = useId();
  const { pulse, give } = usePulse();
  return (
    <section className="pulse" aria-labelledby={title}>
      <h2 id={title}>Climate pulse{pulse?.example && <small>Example</small>}</h2>
      <Dial pulse={pulse} />
      <fieldset>
        <legend>How do you feel about the climate today?</legend>
        {FEELS.map(({ word, colour }, feel) => {
          const Face = FACES[feel];
          return (
            <button key={word} type="button" aria-pressed={pulse?.mine === feel} aria-label={word} title={word} style={{ "--tone": colour } as CSSProperties} onClick={() => void give(feel)}>
              <Face aria-hidden="true" />
            </button>
          );
        })}
      </fieldset>
      <Vitals />
    </section>
  );
}

/** The same, folded to one line above the timeline when there is no room beside it. */
export function PulseFold() {
  const { pulse } = usePulse();
  const score = pulse?.score ?? null;
  return (
    <details className="pulse-fold">
      <summary>
        <b>Climate pulse</b>
        {score === null ? <span>Say how you feel</span> : <span><i style={{ background: feelOf(score).colour }} /> {score}, {feelOf(score).word.toLowerCase()}</span>}
      </summary>
      <Pulse />
    </details>
  );
}

const R = 82;
const at = (score: number) => {
  const turn = Math.PI * (1 - score / 100);
  return `${(100 + R * Math.cos(turn)).toFixed(2)} ${(96 - R * Math.sin(turn)).toFixed(2)}`;
};

/** Half a circle in five parts. The dot stands where everybody's answers meet. */
function Dial({ pulse }: { pulse?: PulseView }) {
  const score = pulse?.score ?? null;
  const people = pulse?.people ?? 0;
  const part = 100 / FEELS.length;
  const before = pulse?.before;
  return (
    <div className="dial">
      <svg viewBox="0 0 200 104" aria-hidden="true">
        {FEELS.map(({ word, colour }, i) => (
          <path key={word} d={`M${at(i * part + (i ? 1.2 : 0))}A${R} ${R} 0 0 1 ${at((i + 1) * part - (i < FEELS.length - 1 ? 1.2 : 0))}`} stroke={colour} />
        ))}
        {score !== null && (
          <g style={{ transform: `rotate(${score * 1.8}deg)` }}>
            <circle cx={100 - R} cy="96" r="9" />
          </g>
        )}
      </svg>
      <p>
        {score === null ? <b className="dial-none">{pulse ? "Nobody yet" : "\u00a0"}</b> : <b>{score}</b>}
        <span>{score === null ? (pulse ? "Be the first today" : "\u00a0") : feelOf(score).word}</span>
      </p>
      <small>
        {people > 0 && `${people.toLocaleString("en-GB")} ${people === 1 ? "person" : "people"} today`}
        {people > 0 && before && ". "}
        {before && `${dayName(before.day)} ${before.score}`}
      </small>
    </div>
  );
}

const DAY = 86_400_000;
const dayName = (day: string) => (!day || day === pulseDay(new Date(Date.now() - DAY)) ? "Yesterday" : new Date(day).toLocaleDateString("en-GB", { weekday: "long", timeZone: "UTC" }));

/** Like prices on a money site, but for the planet. Each line opens the place it was measured. */
function Vitals() {
  return (
    <ul className="vitals">
      {VITALS.map(({ name, value, unit, change, up, good, by, when, url }) => {
        const Way = up ? ArrowUp : ArrowDown;
        return (
          <li key={name}>
            <a href={url} target="_blank" rel="noopener noreferrer">
              <b>{name}</b>
              <strong>{value} <span>{unit}</span></strong>
              <small>{by}, {when}</small>
              <small data-good={good}><Way aria-hidden="true" /> {change}</small>
            </a>
          </li>
        );
      })}
    </ul>
  );
}
