"use client";

import { useEffect, useRef, type KeyboardEvent } from "react";
import Link from "next/link";
import { ChevronLeft, ChevronRight } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Over } from "@/components/shop/over";
import { Money, Picture } from "@/components/shop/puppet";
import { SoldWhere } from "@/components/shop/shelf";
import { PuppetTrade } from "@/components/shop/trade";
import { toCard, toShelf } from "@/components/shop/use-address";
import { avax } from "@/lib/market/money";
import { nameOf, pictureOf, type Trait } from "@/lib/market/puppets";
import { isMine, listingOf, nameOfOwner, ownerOf } from "@/lib/market/read";
import type { MarketView } from "@/lib/market/types";
import { beside, madeOf } from "@/lib/shelf";

interface Props {
  id: number;
  view: MarketView;
  me: string | null;
  /** What the shelf shows. The arrows walk along it. */
  list: number[];
  onWalk: (id: number) => void;
  onTrait: (trait: Trait, value: string) => void;
  onClose: () => void;
}

/** One puppet up close: whose it is, what it costs, what makes it rare, and what it was sold for. */
export function PuppetWindow({ id, view, me, list, onWalk, onTrait, onClose }: Props) {
  const [before, after] = beside(id, list);
  const narrowed = useRef(false);
  useEffect(() => { for (const next of [before, after]) new window.Image().src = pictureOf(next); }, [before, after]);

  const walk = (e: KeyboardEvent) => {
    const to = { ArrowLeft: before, ArrowRight: after }[e.key];
    if (!to || e.altKey || e.ctrlKey || e.metaKey || (e.target as HTMLElement).closest("input, select, textarea, [role='combobox'], [role='listbox']")) return;
    e.preventDefault();
    onWalk(to);
  };

  const owner = ownerOf(view, id);
  const price = listingOf(view, id);
  const sales = view.sales.filter((s) => s.id === id);
  return (
    <Over
      title={nameOf(id)}
      className="puppet-window"
      tools={
        <>
          <Button type="button" variant="quiet" size="icon" aria-label="Previous puppet" onClick={() => onWalk(before)}><ChevronLeft aria-hidden="true" /></Button>
          <Button type="button" variant="quiet" size="icon" aria-label="Next puppet" onClick={() => onWalk(after)}><ChevronRight aria-hidden="true" /></Button>
        </>
      }
      onKeyDown={walk}
      onClose={onClose}
      onClosed={() => (narrowed.current ? toShelf() : toCard(`[data-puppet="${id}"]`))}
    >
      <Picture key={id} id={id} first />
      <div className="puppet-about">
        <div>
          <p>{owner ? isMine(view, id, me) ? "Yours" : <>Owned by <Link href={`/profile/${owner}`}>{nameOfOwner(owner)}</Link></> : "\u00a0"}</p>
          {(price || sales[0]) && <p className="over-price">{!price && <span>Last sale</span>}<Money wei={(price ?? sales[0]).price} usd={view.usd} /></p>}
        </div>
        <PuppetTrade key={id} id={id} view={view} me={me} />
        <ul className="puppet-traits">
          {madeOf(id).map(({ trait, value, count }) => (
            <li key={trait}>
              <button type="button" onClick={() => { narrowed.current = true; onTrait(trait, value); }} aria-label={`${trait}: ${value}, ${count} of 1,000. Show them`}>
                <span>{trait}</span><b>{value}</b><small>{count === 1 ? "The only one" : `${count} of 1,000`}</small>
              </button>
            </li>
          ))}
        </ul>
        {sales.length > 0 && (
          <div className="puppet-sales">
            <h3>Sold before</h3>
            <ul>{sales.map((s, i) => <li key={i}><b>{avax(s.price)}</b><SoldWhere sale={s} /></li>)}</ul>
          </div>
        )}
      </div>
    </Over>
  );
}
