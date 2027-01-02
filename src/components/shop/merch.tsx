"use client";

import Image from "next/image";
import { Check } from "lucide-react";
import { Over } from "@/components/shop/over";
import { toCard } from "@/components/shop/use-address";
import { Button } from "@/components/ui/button";
import { useWants } from "@/hooks/use-project-votes";
import { MERCH, plannedPrice, STAR, type Merch as Thing } from "@/lib/merch";
import type { Votes } from "@/lib/project-votes";
import { inCoins } from "@/lib/shop";

interface WantProps { thing: Thing; wants?: Votes; onWant: () => void; /** The one main button on the screen. */ main?: boolean }

/** One tap says you want it, one more takes it back. Nothing is ordered. */
function Want({ thing, wants, onWant, main }: WantProps) {
  const { count = 0, mine = false } = wants ?? {};
  return (
    <Button type="button" variant={main ? "sun" : "plain"} className="want" aria-pressed={mine} aria-label={`I want one: ${thing.name}${count ? `, ${count} so far` : ""}`} onClick={onWant}>
      {mine && <Check aria-hidden="true" />}I want one{count > 0 && <b>{count.toLocaleString("en-GB")}</b>}
    </Button>
  );
}

interface Props {
  /** The thing in the address, if any. */
  asked: string | null;
  onOpen: (id: string) => void;
  onClose: () => void;
}

/** Iggy at the top, then everything we would like to make. People say what they want, and that gets made first. */
export function Merch({ asked, onOpen, onClose }: Props) {
  const { votes, vote, error } = useWants();
  const thing = MERCH.find((m) => m.id === asked);
  const want = (of: Thing) => ({ thing: of, wants: votes[of.id], onWant: () => void vote(of.id) });
  return (
    <>
      <section className="merch-top" aria-labelledby="merch">
        <span><Image src="/shop/merch/hero.webp" alt="Iggy the polar bear as a soft toy, with a mug, a beanie and folded T-shirts" fill priority sizes="(min-width: 768px) 1200px, 180vw" /></span>
        <div>
          <h1 id="merch">Take Iggy home</h1>
          <p>These are designs, not for sale yet. What you want most gets made first.</p>
          <Want {...want(STAR)} main />
        </div>
      </section>
      <section aria-label="Designs">
        <ul className="merch">
          {MERCH.map((m) => (
            <li key={m.id}>
              <button type="button" data-merch={m.id} onClick={() => onOpen(m.id)}>
                <Image src={m.picture} alt="" width={800} height={800} sizes="(min-width: 768px) 392px, 50vw" />
                <b>{m.name}</b>
                <small>{plannedPrice(m)}</small>
              </button>
              <Want {...want(m)} />
            </li>
          ))}
        </ul>
        {error && <p className="said-error" role="alert">{error}</p>}
      </section>
      {thing && (
        <Over title={thing.name} className="merch-window" onClose={onClose} onClosed={() => toCard(`[data-merch="${thing.id}"]`)}>
          <Image src={thing.picture} alt={`Design for the ${thing.name}`} width={800} height={800} sizes="480px" />
          <p>{thing.line} {thing.made}</p>
          <p className="over-price"><b>{plannedPrice(thing)}</b>{thing.coins !== null && <small>or {inCoins(thing.coins)}, once merch is funded</small>}</p>
          <Want {...want(thing)} main />
          {error && <p className="said-error" role="alert">{error}</p>}
        </Over>
      )}
    </>
  );
}
