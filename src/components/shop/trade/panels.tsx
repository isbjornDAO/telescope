"use client";

import { useState } from "react";
import { erc721Abi, formatEther, type Address } from "viem";
import { useReadContract } from "wagmi";
import { Money } from "@/components/shop/puppet";
import { AT_ONCE, CHAIN_ID, LISTING_DAYS, OFFER_DAYS, PUPPETS, SEAPORT } from "@/lib/market/config";
import { avax, readPrice } from "@/lib/market/money";
import { listingOf, nameOfOwner, numbersOf, offersFor } from "@/lib/market/read";
import type { MarketView, Price } from "@/lib/market/types";
import { DaysRow, Deal, PriceRow, Row } from "./parts";
import { getsOf, oddOffer, oddPrice, undercut } from "./terms";
import { wish, type Trading, type Wish } from "./use-trade";

/** What every panel gets. */
export interface Common {
  trade: Trading;
  view: MarketView;
  me: string | null;
  onBack?: () => void;
  onDone: () => void;
}

const inBox = (wei?: string) => (wei ? formatEther(BigInt(wei)) : "");
const share = ({ royalty }: MarketView) => (royalty ? `Isbjorn gets ${royalty.bps / 100}%.` : "");

export function Buy({ price, ...common }: Common & { price: Price | null }) {
  // Sold or taken down while this was open. When a try of theirs ran into it, that already says so.
  if (!price) return <Deal {...common} deed={null} label="" over>{common.trade.run?.why === undefined && <p>It is not for sale any more.</p>}</Deal>;
  return (
    <Deal {...common} deed={{ do: "buy", seen: price }} label={`Buy for ${avax(price.price)}`}>
      <Row label="You pay"><Money wei={price.price} usd={common.view.usd} /><p className="fine">Plus a small network fee.</p></Row>
    </Deal>
  );
}

/** One puppet or many, for the first time or at another price. */
export function Sell({ ids, ...common }: Common & { ids: number[] }) {
  const { trade, view, me } = common;
  const had = trade.run?.deed.do === "sell" ? trade.run.deed : null;
  const many = ids.length > 1;
  const was = many ? null : listingOf(view, ids[0]);
  const [typed, setTyped] = useState(inBox(had?.price ?? was?.price));
  const [days, setDays] = useState(had?.days ?? LISTING_DAYS[0]);
  const { data: allowed } = useReadContract({ address: PUPPETS, abi: erc721Abi, functionName: "isApprovedForAll", args: [me as Address, SEAPORT], chainId: CHAIN_ID, query: { enabled: many && !!me } });

  const price = readPrice(typed);
  const odd = price && oddPrice(view, ids, price);
  const amount = price && avax(price);
  return (
    <Deal
      {...common}
      deed={price && view.royalty ? { do: "sell", ids, price: price.toString(), days } : null}
      label={!amount ? (was ? "Change price" : "Sell") : was ? `Change to ${amount}` : many ? `Sell ${ids.length} for ${amount} each` : `Sell for ${amount}`}
    >
      <PriceRow label={many ? "Price each" : "Price"} typed={typed} onType={setTyped} usd={view.usd} />
      <DaysRow days={LISTING_DAYS} picked={days} onPick={setDays} />
      <Row label="You get">
        {price && view.royalty ? <Money wei={getsOf(price, view.royalty).toString()} usd={view.usd} /> : "–"}{many && price ? " each" : ""}
        <p className="fine">{share(view)}</p>
      </Row>
      {odd && <p className="trade-odd">{odd}</p>}
      {price && undercut(view, ids, price, days) && <p className="fine">The old price comes down first. That costs a small network fee.</p>}
      {many && !allowed && <p className="fine">Your wallet first asks to allow swaps for all your puppets. Each one only moves when somebody pays its price.</p>}
      {ids.length > AT_ONCE && <p className="fine">Your wallet asks you to confirm {Math.ceil(ids.length / AT_ONCE)} times, {AT_ONCE} puppets at a time.</p>}
    </Deal>
  );
}

/** Money for one puppet, or for any when there is no `id`. */
export function Offer({ id, place, had: before, ...common }: Common & { id: number | null; place: string; had?: Wish | null }) {
  const { trade, view } = common;
  const had = trade.run?.deed.do === "offer" ? trade.run.deed : null;
  const [typed, setTyped] = useState(had ? inBox(had.price) : before?.typed ?? "");
  const [days, setDays] = useState(had?.days ?? before?.days ?? OFFER_DAYS[0]);
  const price = readPrice(typed);
  const odd = price && oddOffer(view, id, price);
  const top = id === null ? numbersOf(view).topOffer : offersFor(view, id)[0];
  return (
    <Deal {...common} deed={price ? { do: "offer", id, price: price.toString(), days } : null} label={price ? `Offer ${avax(price)}` : "Offer"} onConnect={() => wish({ place, typed, days })}>
      <PriceRow label="You offer" typed={typed} onType={setTyped} usd={view.usd} />
      <DaysRow days={OFFER_DAYS} picked={days} onPick={setDays} />
      {odd && <p className="trade-odd">{odd}</p>}
      <p className="fine">The money stays in your own wallet until {id === null ? "an" : "the"} owner says yes.{top && ` The highest offer so far is ${avax(top.price)}.`}</p>
    </Deal>
  );
}

export function SayYes({ id, seen, ...common }: Common & { id: number; seen: Price }) {
  const { view } = common;
  return (
    <Deal {...common} deed={view.royalty && { do: "yes", seen, id }} label="Say yes">
      <Row label="You get">
        {view.royalty ? <Money wei={getsOf(BigInt(seen.price), view.royalty).toString()} usd={view.usd} /> : "–"}
        <p className="fine">{share(view)}</p>
      </Row>
      <Row label="It goes to">{nameOfOwner(seen.maker)}</Row>
      {listingOf(view, id) && <p className="fine">Its price comes down first. That costs a small network fee.</p>}
    </Deal>
  );
}

const FEE = "This costs a small network fee.";
export const Down = ({ id, ...common }: Common & { id: number }) => <Deal {...common} deed={{ do: "down", id }} label="Take it down" always><p>{FEE}</p></Deal>;
export const TakeBack = ({ seen, ...common }: Common & { seen: Price }) => <Deal {...common} deed={{ do: "back", seen }} label="Take it back" always><p>{FEE}</p></Deal>;
export const PlainMoney = ({ most, ...common }: Common & { most?: string }) => <Deal {...common} deed={{ do: "money", most }} label="Turn it into plain AVAX" always><p>{FEE}</p></Deal>;
export const OldDown = ({ count, ...common }: Common & { count: number }) => <Deal {...common} deed={{ do: "old-down" }} label={count === 1 ? "Take it down" : "Take them down"} always><p>{FEE}</p></Deal>;
export const AllDown = ({ prices = 0, offers = 0, ...common }: Common & { prices?: number; offers?: number }) => (
  <Deal {...common} deed={{ do: "all-down" }} label="Take everything down" always>
    <p>
      {[prices && (prices === 1 ? "Your puppet goes off sale" : `Your ${prices} puppets go off sale`), offers && (offers === 1 ? "your offer comes back" : `your ${offers} offers come back`)].filter(Boolean).join(" and ").replace(/^y/, "Y") || "Everything this wallet has signed comes down"}, in one payment. {FEE}
    </p>
    <p className="fine">That goes for some other markets too, such as OpenSea.</p>
  </Deal>
);
