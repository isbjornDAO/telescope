"use client";

import { useEffect, useRef, useState } from "react";
import { erc20Abi, type Address } from "viem";
import { useReadContract } from "wagmi";
import { Money, Picture } from "@/components/shop/puppet";
import { useSignIn } from "@/components/sign-in/context";
import { Button } from "@/components/ui/button";
import { Dialog, DialogContent, DialogDescription, DialogTitle } from "@/components/ui/dialog";
import { CHAIN_ID, STEP, WAVAX } from "@/lib/market/config";
import { avax } from "@/lib/market/money";
import { nameOf } from "@/lib/market/puppets";
import { isMine, listingOf, nameOfOwner, offersBy, offersFor, offersTrades, ownerOf } from "@/lib/market/read";
import type { MarketView, Price } from "@/lib/market/types";
import { useAsleep } from "@/components/shop/use-market";
import { AllDown, Buy, Down, Offer, OldDown, PlainMoney, SayYes, Sell, TakeBack } from "./panels";
import { Row } from "./parts";
import { oldOf, until, type Deed } from "./terms";
import { takeWish, useTrade, wish } from "./use-trade";

interface Panel { do: Deed["do"]; seen?: Price }
interface One { id: number; view: MarketView; me: string | null }

/** The buttons and steps for one puppet: buy, offer, sell, change price, take down, say yes to an offer. Sits in the puppet window. */
export const PuppetTrade = (props: One) => <OnePuppet key={props.me} {...props} />;

function OnePuppet({ id, view, me }: One) {
  const place = `puppet ${id}`;
  const trade = useTrade(place, me);
  const signIn = useSignIn();
  const [open, setOpen] = useState<Panel | null>(null);
  const [every, setEvery] = useState(false);
  const root = useRef<HTMLDivElement>(null);
  const from = useRef<string | null>(null);

  // Whoever had to sign in first is back where they pressed.
  useEffect(() => {
    const had = me ? takeWish(place) : null;
    if (had?.panel) setOpen(had.panel);
  }, [me, place]);
  // Going back puts the keyboard on the button it came from.
  useEffect(() => {
    if (open || !from.current) return;
    root.current?.querySelector<HTMLElement>(`[data-do="${from.current}"]`)?.focus();
    from.current = null;
  }, [open]);

  const yours = isMine(view, id, me);
  const price = listingOf(view, id);
  const press = (panel: Panel) => {
    if (me || !view.open) return setOpen(panel);
    wish({ place, panel });
    signIn.open();
  };
  const close = () => {
    from.current = open && `${open.do} ${open.seen?.hash ?? ""}`;
    setOpen(null);
  };

  const running = trade.run?.deed;
  const panel: Panel | null = running ? { do: running.do, seen: "seen" in running ? running.seen : undefined } : open && ["sell", "down", "yes"].includes(open.do) === yours ? open : null;
  if (panel) {
    const common = { trade, view, me, onBack: close, onDone: close };
    const { seen } = panel;
    if (panel.do === "buy") return <Buy {...common} price={price} />;
    if (panel.do === "offer") return <Offer {...common} id={id} place={place} />;
    if (panel.do === "sell") return <Sell {...common} ids={[id]} />;
    if (panel.do === "down") return <Down {...common} id={id} />;
    if (panel.do === "yes" && seen) return <SayYes {...common} id={id} seen={seen} />;
    if (panel.do === "back" && seen) return <TakeBack {...common} seen={seen} />;
    if (running?.do === "money") return <PlainMoney {...common} most={running.most} />;
    // The way out when the shop has lost track of a price.
    if (running?.do === "all-down") return <AllDown {...common} />;
  }

  const may = offersTrades(view);
  const own = offersBy(view, me).find((o) => o.id === id);
  // Nobody knows whose it is yet, or trading is off and there is nothing of yours to take back.
  if (!ownerOf(view, id) || (!may && !own && !(yours && price))) return <div className="trade" ref={root} />;
  if (yours) {
    const offers = may ? offersFor(view, id) : [];
    return (
      <div className="trade" ref={root}>
        {price && <Row label="For sale">until {until(price.endsAt)}</Row>}
        <div className="trade-do">
          {may && <Button type="button" variant={price ? "plain" : "sun"} data-do="sell " onClick={() => press({ do: "sell" })}>{price ? "Change price" : "Sell"}</Button>}
          {price && <Button type="button" variant="plain" data-do="down " onClick={() => press({ do: "down" })}>Take it down</Button>}
        </div>
        {offers.length > 0 && (
          <div className="trade-offers">
            <h3>Offers</h3>
            <ul>
              {offers.slice(0, every ? undefined : 3).map((o) => (
                <li key={o.hash}>
                  <p><Money wei={o.price} usd={view.usd} /></p>
                  <p className="fine">{nameOfOwner(o.maker)}, until {until(o.endsAt)}</p>
                  <Button type="button" variant="plain" size="sm" data-do={`yes ${o.hash}`} onClick={() => press({ do: "yes", seen: o })} aria-label={`Say yes to ${avax(o.price)} from ${nameOfOwner(o.maker)}`}>Say yes</Button>
                </li>
              ))}
            </ul>
            {offers.length > 3 && !every && <Button type="button" variant="link" onClick={() => setEvery(true)}>Show all {offers.length}</Button>}
          </div>
        )}
      </div>
    );
  }
  return (
    <div className="trade" ref={root}>
      {may && (price || !own) && (
        <div className="trade-do">
          {price && <Button type="button" data-do="buy " onClick={() => press({ do: "buy" })}>Buy for {avax(price.price)}</Button>}
          {!own && <Button type="button" variant={price ? "plain" : "sun"} data-do="offer " onClick={() => press({ do: "offer" })}>Make an offer</Button>}
        </div>
      )}
      {own && (
        <ul className="trade-offers">
          <li>
            <p>Your offer <Money wei={own.price} usd={view.usd} /></p>
            <p className="fine">until {until(own.endsAt)}</p>
            <Button type="button" variant="plain" size="sm" data-do={`back ${own.hash}`} onClick={() => press({ do: "back", seen: own })}>Take it back</Button>
          </li>
        </ul>
      )}
    </div>
  );
}

/** A window: offer for any puppet. */
export function AnyOffer({ view, me, onClose }: { view: MarketView; me: string | null; onClose: () => void }) {
  const trade = useTrade("any", me);
  const [had] = useState(() => takeWish("any"));
  return (
    <Dialog open onOpenChange={(on) => !on && onClose()}>
      <DialogContent className="happening trade-window">
        <DialogTitle>Offer for any puppet</DialogTitle>
        <DialogDescription className="fine">Any owner can say yes. They choose which puppet you get.</DialogDescription>
        <Offer id={null} place="any" had={had} trade={trade} view={view} me={me} onDone={onClose} />
      </DialogContent>
    </Dialog>
  );
}

/** How many pictures show before the rest is a number. */
const FEW = 5;

/** A window: put several of yours up for sale at one price. */
export function SellMany({ ids, view, me, onClose }: { ids: number[]; view: MarketView; me: string | null; onClose: () => void }) {
  const trade = useTrade("many", me);
  // Once they are for sale the shelf lets go of them, and this window still has to say how it went.
  const [these] = useState(ids);
  const picked = trade.run?.deed.do === "sell" ? trade.run.deed.ids : these;
  return (
    <Dialog open onOpenChange={(on) => !on && onClose()}>
      <DialogContent className="happening trade-window" aria-describedby={undefined}>
        <DialogTitle>Sell {picked.length === 1 ? nameOf(picked[0]) : `${picked.length} puppets`}</DialogTitle>
        {!trade.run?.done && (
          <ul className="trade-few" aria-label={picked.map(nameOf).join(", ")}>
            {picked.slice(0, FEW).map((id) => <li key={id}><Picture id={id} /></li>)}
            {picked.length > FEW && <li>+{picked.length - FEW}</li>}
          </ul>
        )}
        <Sell ids={picked} trade={trade} view={view} me={me} onDone={onClose} />
      </DialogContent>
    </Dialog>
  );
}

/** A few quiet lines under "Yours": your open offers, money that waits, what you signed long ago, and taking everything down. Nothing when there is nothing. */
export function YourTrades({ view, me }: { view: MarketView; me: string | null }) {
  const trade = useTrade("yours", me);
  const [open, setOpen] = useState<Panel | null>(null);
  const old = useAsleep(view, me);
  const { data: saved } = useReadContract({ address: WAVAX, abi: erc20Abi, functionName: "balanceOf", args: [me as Address], chainId: CHAIN_ID, query: { enabled: !!me, refetchInterval: 30_000 } });
  if (!me) return null;

  const offers = offersBy(view, me);
  const selling = new Set(view.listings.filter((l) => isMine(view, l.id ?? 0, me)).map((l) => l.id)).size;
  const promised = offers.reduce((sum, o) => sum + BigInt(o.price), BigInt(0));
  // Only when the shop knows every offer: money that counts for one is not free.
  const free = saved !== undefined && view.checkedAt && saved - promised >= STEP ? saved - promised : null;

  const running = trade.run?.deed;
  const panel = running ?? open;
  if (panel) {
    const common = { trade, view, me, onBack: () => setOpen(null), onDone: () => setOpen(null) };
    return (
      <section className="trade-yours">
        {panel.do === "back" && panel.seen ? <TakeBack {...common} seen={panel.seen} /> : panel.do === "all-down" ? <AllDown {...common} prices={selling} offers={offers.length} /> : panel.do === "old-down" ? <OldDown {...common} count={old.length} /> : <PlainMoney {...common} most={running?.do === "money" ? running.most : undefined} />}
      </section>
    );
  }
  if (!offers.length && !free && !old.length && selling < 2) return null;
  return (
    <section className="trade-yours" aria-label="Your offers and prices">
      {(offers.length > 0 || free || old.length > 0) && (
        <ul className="trade-offers">
          {offers.map((o) => (
            <li key={o.hash}>
              <p>Your offer <Money wei={o.price} usd={view.usd} /></p>
              <p className="fine">{o.id === null ? "For any puppet" : `For ${nameOf(o.id)}`}, until {until(o.endsAt)}</p>
              <Button type="button" variant="plain" size="sm" onClick={() => setOpen({ do: "back", seen: o })} aria-label={`Take back your offer of ${avax(o.price)} for ${o.id === null ? "any puppet" : nameOf(o.id)}`}>Take it back</Button>
            </li>
          ))}
          {free && (
            <li>
              <p>Yours to use <Money wei={free.toString()} usd={view.usd} /></p>
              <p className="fine">Waits for your next offer.</p>
              <Button type="button" variant="plain" size="sm" onClick={() => setOpen({ do: "money" })}>Turn it into plain AVAX</Button>
            </li>
          )}
          {old.length > 0 && (
            <li>
              <p>{oldOf(old)}</p>
              <p className="fine">Still signed, so {old.length === 1 ? "it" : "they"} could count again.</p>
              <Button type="button" variant="plain" size="sm" onClick={() => setOpen({ do: "old-down" })}>Take {old.length === 1 ? "it" : "them"} down</Button>
            </li>
          )}
        </ul>
      )}
      {offers.length + selling + old.length > 1 && <Button type="button" variant="quiet" onClick={() => setOpen({ do: "all-down" })}>Take everything down</Button>}
    </section>
  );
}
