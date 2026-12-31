"use client";

import type { ReactNode } from "react";
import { Button } from "@/components/ui/button";
import { Money, Picture } from "@/components/shop/puppet";
import { avax } from "@/lib/market/money";
import { nameOf } from "@/lib/market/puppets";
import { numbersOf } from "@/lib/market/read";
import type { MarketView, Price } from "@/lib/market/types";
import { inTheWindow } from "@/lib/shelf";

interface Props {
  view: MarketView;
  prices: Map<number, Price>;
  /** The market has not answered yet, and something may be for sale. */
  waiting: boolean;
  /** People can trade. */
  open: boolean;
  /** The market was asked and did not answer. */
  silent: boolean;
  owner: boolean;
  onOpen: (id: number) => void;
  onOffer: () => void;
  onSell: () => void;
  onAgain: () => void;
}

/** The shop window: three puppets, what they cost, and the one thing to press. */
export function Front({ view, prices, waiting, open, silent, owner, onOpen, onOffer, onSell, onAgain }: Props) {
  const { from, topOffer, lastSale, owners, forSale } = numbersOf(view);
  const cheapest = Array.from(prices.keys())[0];
  const money = (p: { price: string } | null) => p && <Money wei={p.price} usd={view.usd} />;
  // While people can trade a row keeps its place, with a dash until there is something to say. Before that only what is known shows.
  const facts: [string, ReactNode, boolean][] = [
    ["From", money(from), open],
    ["Top offer", money(topOffer), open],
    ["Last sale", money(lastSale), true],
    ["Owners", owners && <b>{owners}</b>, true],
    ["For sale", forSale > 0 && <b>{forSale}</b>, waiting],
  ];
  return (
    <section className="shop-front" aria-labelledby="puppets">
      <div className="shop-about">
        <header>
          <h2 id="puppets">Puppets</h2>
          <p>1,000 puppets on a mission to the Arctic.</p>
        </header>
        <dl>
          {facts.filter(([, value, keeps]) => value || keeps).map(([label, value]) => (
            <div key={label}><dt>{label}</dt><dd>{value || <span aria-label="Not known yet">–</span>}</dd></div>
          ))}
        </dl>
        <div className="shop-do">
          {waiting ? <i className="waiting" aria-hidden="true" />
            : from ? <Button type="button" onClick={() => onOpen(cheapest)}>Buy from {avax(from.price)}</Button>
            : <Button type="button" onClick={onOffer}>Make an offer</Button>}
          {owner ? <Button type="button" variant="plain" onClick={onSell}>Sell yours</Button>
            : from && <Button type="button" variant="plain" onClick={onOffer}>Make an offer</Button>}
          {silent ? <p>Prices did not load. <Button type="button" variant="link" onClick={onAgain}>Try again</Button></p>
            : !open && <p>Trading opens soon.</p>}
        </div>
      </div>
      <ul className="shop-three">
        {inTheWindow(prices).map((id) => {
          const price = prices.get(id);
          return (
            <li key={id}>
              <button type="button" className="puppet" data-puppet={id} onClick={() => onOpen(id)} aria-label={`${nameOf(id)}${price ? `, for sale at ${avax(price.price)}` : ""}`}>
                <Picture id={id} first />
                {price && <span className="price-tag">{avax(price.price)}</span>}
              </button>
            </li>
          );
        })}
      </ul>
    </section>
  );
}
