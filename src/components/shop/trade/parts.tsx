"use client";

import { useEffect, useRef, type ReactNode } from "react";
import { Check } from "lucide-react";
import { Picture } from "@/components/shop/puppet";
import { useSignIn } from "@/components/sign-in/context";
import { Button } from "@/components/ui/button";
import { txUrl } from "@/lib/market/config";
import { avax, dollars, readPrice } from "@/lib/market/money";
import type { MarketView } from "@/lib/market/types";
import { badPrice, endOf, nowOf, stepOf, typing, type Deed } from "./terms";
import type { Run, Trading } from "./use-trade";

/** A name and what it is, in the same two columns as the traits below. */
export const Row = ({ label, children }: { label: string; children: ReactNode }) => <div className="trade-row"><span>{label}</span><div>{children}</div></div>;

/** The price box: numbers only, and dollars as you type. */
export function PriceRow({ label, typed, onType, usd }: { label: string; typed: string; onType: (typed: string) => void; usd: number | null }) {
  const price = readPrice(typed);
  const bad = badPrice(typed);
  return (
    <label className="trade-row">
      <span>{label}</span>
      <div>
        <span className="trade-box">
          <input inputMode="decimal" autoComplete="off" enterKeyHint="done" placeholder="0" autoFocus value={typed} onChange={(e) => onType(typing(e.target.value, typed))} aria-invalid={!!bad} />
          <b>AVAX</b>
          {price && <small>{dollars(price, usd)}</small>}
        </span>
        {bad && <span className="trade-odd" role="alert">{bad}</span>}
      </div>
    </label>
  );
}

/** For how long, as pills. */
export const DaysRow = ({ days, picked, onPick }: { days: number[]; picked: number; onPick: (days: number) => void }) => (
  <div className="trade-row" role="group" aria-label="For how long">
    <span aria-hidden="true">For</span>
    <div className="kinds">{days.map((d) => <button key={d} type="button" aria-pressed={d === picked} onClick={() => onPick(d)}>{d === 1 ? "1 day" : `${d} days`}</button>)}</div>
  </div>
);

export const Receipt = ({ tx }: { tx: string }) => <a href={txUrl(tx)} target="_blank" rel="noreferrer">Receipt</a>;

/** The keyboard, and whoever listens to the page, go along with what has just appeared. */
function useArrive<T extends HTMLElement>() {
  const ref = useRef<T>(null);
  useEffect(() => ref.current?.focus({ preventScroll: true }), []);
  return ref;
}

interface DealProps {
  trade: Trading;
  view: MarketView;
  me: string | null;
  /** What the yellow button does. Null while something is missing. */
  deed: Deed | null;
  label: string;
  /** Works while trading is off as well. */
  always?: boolean;
  /** Nothing is left to do here: only the way back. */
  over?: boolean;
  children?: ReactNode;
  /** Before the sign-in window opens, so everything is where it was afterwards. */
  onConnect?: () => void;
  /** The way back to where the buttons were. A window has its own cross. */
  onBack?: () => void;
  onDone: () => void;
}

/** One thing to do, in one place from start to end: its facts and one yellow button, then how far it is, then how it went. */
export function Deal({ trade: { run, start, leave, clear }, view, me, deed, label, always, over, children, onConnect, onBack, onDone }: DealProps) {
  const signIn = useSignIn();
  if (run && !run.done && run.why === undefined) return <OnItsWay run={run} onBack={leave} />;
  if (run?.done) return <Ended run={run} onMore={(more) => start(more, view)} onDone={() => { clear(); onDone(); }} />;
  const closed = !view.open && !always;
  return (
    <form
      className="trade"
      noValidate
      onSubmit={(e) => {
        e.preventDefault();
        if (closed || !deed) return;
        if (me) return start(deed, view);
        onConnect?.();
        signIn.open();
      }}
    >
      {children}
      {run?.why && <p className="said-error" role="alert">{run.why} {run.tx && <Receipt tx={run.tx} />}</p>}
      <div className="trade-do">
        {run?.drastic ? <Button type="button" onClick={() => start({ do: "all-down" }, view)}>Take everything down</Button>
          : !over && <Button type="submit" disabled={closed || !deed}>{closed ? "Trading opens soon" : label}</Button>}
        {onBack && <Button type="button" variant={over ? "plain" : "quiet"} onClick={() => { clear(); onBack(); }}>Back</Button>}
      </div>
    </form>
  );
}

/** Every question the wallet gets, ticked off one by one, and whose turn it is. */
function OnItsWay({ run: { now, queued }, onBack }: { run: Run; onBack: () => void }) {
  const ref = useArrive<HTMLDivElement>();
  const { steps, at, turn, payment, late } = now;
  return (
    <div className="trade" ref={ref} tabIndex={-1}>
      {steps.length > 1 && (
        <ol className="trade-steps">
          {steps.map((step, i) => (
            <li key={i} data-state={i < at ? "done" : i === at ? "now" : undefined} aria-current={i === at ? "step" : undefined}>
              <i aria-hidden="true">{i < at ? <Check /> : i + 1}</i>
              {stepOf(step)}{i < at && <span className="sr-only">, done</span>}
            </li>
          ))}
        </ol>
      )}
      <p className="trade-now" role="status" data-turn={turn}>{queued ? "Your last payment is still on its way. This comes next." : nowOf(now)} {late && payment && <Receipt tx={payment.tx} />}</p>
      {turn !== "chain" && <div className="trade-do"><Button type="button" variant="quiet" onClick={onBack}>Back</Button></div>}
    </div>
  );
}

/** Done: what it is about, one sentence and the receipt. Money from an offer is one press away from plain AVAX. */
function Ended({ run: { deed, done }, onMore, onDone }: { run: Run; onMore: (deed: Deed) => void; onDone: () => void }) {
  const ref = useArrive<HTMLDivElement>();
  const id = deed.do === "buy" ? deed.seen.id : deed.do === "down" || deed.do === "yes" || deed.do === "offer" ? deed.id : deed.do === "sell" ? deed.ids[0] : null;
  const waits = deed.do === "yes" ? done?.gets : deed.do === "back" && done?.tx ? deed.seen.price : undefined;
  return (
    <div className="trade" ref={ref} tabIndex={-1} role="status">
      <div className="trade-end">
        {id && <Picture id={id} />}
        <p><b>{endOf(deed, done?.gets)}</b>{done?.tx && <Receipt tx={done.tx} />}</p>
      </div>
      {waits && <p>One more press turns the {avax(waits)} into plain AVAX.</p>}
      <div className="trade-do">
        {waits && <Button type="button" onClick={() => onMore({ do: "money", most: waits })}>Turn it into plain AVAX</Button>}
        <Button type="button" variant={waits ? "quiet" : "plain"} onClick={onDone}>{waits ? "Later" : "Done"}</Button>
      </div>
    </div>
  );
}
