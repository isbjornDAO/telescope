"use client";

import { useId, type CSSProperties } from "react";
import { Annoyed, ArrowDown, ArrowUp, Frown, Laugh, Meh, Smile } from "lucide-react";
import { useQuery, useQueryClient } from "@tanstack/react-query";
import { useActor } from "@/hooks/use-forum";
import { toast } from "@/hooks/use-toast";
import { worldFetch } from "@/hooks/use-world";
import { FEELS, feelOf, withMine, type PulseView } from "@/lib/pulse";
import { LAST_KNOWN, measured, type Vital } from "@/lib/vitals";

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

/** What was measured last. It looks again by itself. */
function useVitals() {
  const { data, isPending } = useQuery({ queryKey: ["vitals"], queryFn: async () => (await worldFetch<{ list: Vital[] }>("/api/pulse/vitals")).list, staleTime: 10 * 60_000, refetchInterval: 15 * 60_000, retry: false });
  return { list: data ?? (isPending ? [] : LAST_KNOWN) };
}

/** How the planet is doing right now, then how people feel about it. */
export function Pulse() {
  const title = useId();
  const { pulse, give } = usePulse();
  const score = pulse?.score ?? null;
  return (
    <section className="pulse" aria-labelledby={title}>
      <h2 id={title}>Climate pulse</h2>
      <Vitals />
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
      {pulse && score !== null && (
        <p className="pulse-feel">
          <i style={{ "--at": `${score}%`, "--tone": feelOf(score).colour } as CSSProperties} aria-hidden="true" />
          <b>{feelOf(score).word}</b> <span>{pulse.people.toLocaleString("en-GB")} {pulse.people === 1 ? "person" : "people"} today{pulse.example && ", example"}</span>
        </p>
      )}
    </section>
  );
}

/** The same, folded to one line above the timeline when there is no room beside it. */
export function PulseFold() {
  const [heat] = useVitals().list;
  return (
    <details className="pulse-fold">
      <summary>
        <b>Climate pulse</b>
        {heat && <span>{heat.value} {heat.unit}, {heat.change}</span>}
      </summary>
      <Pulse />
    </details>
  );
}

/** Like prices on a money site, but for the planet. Each line opens the place it was measured. */
export function Vitals() {
  const { list } = useVitals();
  const year = list.find((v) => v.year)?.year;
  return (
    <ul className="vitals">
      {year && <li className="vitals-year">{year}</li>}
      {list.map(({ id, name, value, unit, change, up, good, by, at, url }) => {
        const Way = up === null ? null : up ? ArrowUp : ArrowDown;
        const when = measured(at);
        return (
          <li key={id}>
            <a href={url} target="_blank" rel="noopener noreferrer">
              <b>{name}</b>
              <strong>{value} <span>{unit}</span></strong>
              <small>{when === "Now" && <i aria-hidden="true" />}{when}, {by}</small>
              <small data-good={up === null ? undefined : good}>{Way && <Way aria-hidden="true" />} {change}</small>
            </a>
          </li>
        );
      })}
    </ul>
  );
}
