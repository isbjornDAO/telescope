"use client";

import { memo, useCallback, useEffect, useRef, useState } from "react";
import { Check, Search, SlidersHorizontal } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Select, SelectContent, SelectItem, SelectTrigger } from "@/components/ui/select";
import { Over } from "@/components/shop/over";
import { Money, Picture, PuppetCard } from "@/components/shop/puppet";
import { SellMany, YourTrades } from "@/components/shop/trade";
import { ask } from "@/components/shop/use-address";
import type { ShelfOf } from "@/components/shop/use-shelf";
import { AT_ONCE, txUrl } from "@/lib/market/config";
import { avax } from "@/lib/market/money";
import { countOf, nameOf, TRAITS, valuesOf, type Picked } from "@/lib/market/puppets";
import { offersTrades } from "@/lib/market/read";
import type { MarketView, Price, Sale } from "@/lib/market/types";
import { askFor, AT_FIRST, dayOf, SORTS, type Show, type Sort } from "@/lib/shelf";

const NAMES: Record<Show, string> = { all: "All", sale: "For sale", yours: "Yours", sold: "Sold" };
const ORDERS: Record<Sort, string> = { low: "Price, low to high", high: "Price, high to low", number: "Number" };

interface Props {
  shelf: ShelfOf;
  view: MarketView;
  me: string | null;
  prices: Map<number, Price>;
  last: Map<number, Sale>;
  onOpen: (id: number) => void;
}

/** All 1,000 puppets: what to see, a search, traits, and the puppets themselves. */
export function Shelf({ shelf, view, me, prices, last, onOpen }: Props) {
  const { show, shows, typed, setTyped, picked, sort, list, sold, owns, waiting } = shelf;
  const [much, setMuch] = useState(AT_FIRST);
  const [narrowing, setNarrowing] = useState(false);
  const narrow = useRef<HTMLButtonElement>(null);
  const [picks, setPicks] = useState<number[]>([]);
  const [selling, setSelling] = useState(false);
  // A new question starts at the top of its answer.
  useEffect(() => setMuch(AT_FIRST), [show, typed, picked, sort]);
  useEffect(() => setPicks([]), [show, me]);
  // Once a puppet is for sale it is not picked any more, however its window was left.
  useEffect(() => setPicks((had) => (had.some((id) => prices.has(id)) ? had.filter((id) => !prices.has(id)) : had)), [prices]);

  const total = show === "sold" ? sold.length : list.length;
  const sorted = prices.size > 0 && show !== "sold";
  const traits = Object.values(picked).length;
  const pick = (id: number) => setPicks((had) => (had.includes(id) ? had.filter((x) => x !== id) : had.length < AT_ONCE ? [...had, id] : had));
  const clear = useCallback(() => ask(Object.fromEntries(TRAITS.map((t) => [askFor(t), null]))), []);

  return (
    <section className="shop-shelf" aria-labelledby="all-puppets">
      <h2 id="all-puppets" className="sr-only" tabIndex={-1}>All puppets</h2>
      <div className="shelf-tools">
        <div className="page-tabs" role="group" aria-label="Which puppets">
          {shows.map(({ id, count }) => (
            <button key={id} type="button" data-state={show === id ? "active" : undefined} aria-pressed={show === id} onClick={() => ask({ show: id === "all" ? null : id })}>
              {NAMES[id]}{count !== null && <span>{count.toLocaleString("en-GB")}</span>}
            </button>
          ))}
        </div>
        <label className="shelf-find field">
          <Search aria-hidden="true" />
          <input type="search" value={typed} onChange={(e) => setTyped(e.target.value)} placeholder="Number or trait" aria-label="Search puppets by number or trait" />
        </label>
        <Button ref={narrow} type="button" variant="plain" className="shelf-narrow" aria-haspopup="dialog" onClick={() => setNarrowing(true)}>
          <SlidersHorizontal aria-hidden="true" /> Traits{traits > 0 && <span>{traits}</span>}
        </Button>
        <div className="shelf-traits"><Traits picked={picked} sort={sorted ? sort : null} onClear={clear} /></div>
      </div>
      <p className="sr-only" aria-live="polite">{waiting ? "" : `${NAMES[show]}, ${total.toLocaleString("en-GB")}`}</p>

      {show === "yours" && <YourTrades view={view} me={me} />}

      {waiting ? (
        <ul className="puppets" aria-busy="true">{Array.from({ length: 12 }, (_, i) => <li key={i}><i className="waiting" /></li>)}</ul>
      ) : !total ? (
        <p className="shelf-none">
          {show === "all" || !shelf.found.length ? "No puppet like that." : show === "sale" ? "None of these is for sale right now." : show === "sold" ? "None of these was ever sold." : owns ? "None of these is yours." : "You have no puppets yet."}{" "}
          {show !== "all" && shelf.found.length > 0 ? <Button type="button" variant="link" onClick={() => ask({ show: null })}>See all {shelf.found.length.toLocaleString("en-GB")}</Button> : <Button type="button" variant="link" onClick={() => { setTyped(""); clear(); }}>Show all 1,000</Button>}
        </p>
      ) : show === "sold" ? (
        <ul className="shelf-sold">
          {sold.slice(0, much).map((s, i) => (
            <li key={`${s.id} ${s.at} ${i}`}>
              <button type="button" data-puppet={s.id} onClick={() => onOpen(s.id)} aria-label={`${nameOf(s.id)}, sold for ${avax(s.price)}`}><Picture id={s.id} /><b>#{s.id}</b></button>
              <span className="sold-for"><Money wei={s.price} usd={view.usd} /></span>
              <SoldWhere sale={s} />
            </li>
          ))}
        </ul>
      ) : (
        <ul className="puppets">
          {list.slice(0, much).map((id) => (
            <li key={id}>
              <PuppetCard id={id} price={prices.get(id)} sale={last.get(id)} usd={view.usd} onOpen={onOpen} />
              {show === "yours" && !prices.has(id) && offersTrades(view) && (
                <button type="button" className="puppet-pick" aria-pressed={picks.includes(id)} aria-label={`Pick ${nameOf(id)} to sell`} onClick={() => pick(id)}><Check aria-hidden="true" /></button>
              )}
            </li>
          ))}
        </ul>
      )}

      {total > much && !waiting && (
        <p className="shelf-more">
          <Button type="button" variant="plain" onClick={() => setMuch(much + AT_FIRST)}>Show more</Button>
          <small>{much} of {total.toLocaleString("en-GB")}</small>
        </p>
      )}

      {picks.length > 0 && (
        <div className="shelf-picks">
          <b>{picks.length} picked</b>
          <Button type="button" variant="quiet" onClick={() => setPicks([])}>Clear</Button>
          <Button type="button" onClick={() => setSelling(true)}>Sell {picks.length === 1 ? nameOf(picks[0]) : picks.length}</Button>
        </div>
      )}
      {selling && <SellMany ids={picks} view={view} me={me} onClose={() => setSelling(false)} />}

      {narrowing && (
        <Over title="Traits" className="shelf-window" onClose={() => setNarrowing(false)} onClosed={() => narrow.current?.focus()}>
          <Traits picked={picked} sort={sorted ? sort : null} onClear={clear} />
          <Button type="button" onClick={() => setNarrowing(false)}>{total ? `Show ${total.toLocaleString("en-GB")}` : "No puppet like that"}</Button>
        </Over>
      )}
    </section>
  );
}

/** When and where it was sold, and the payment itself. */
export const SoldWhere = ({ sale }: { sale: Sale }) => (
  <>
    <span className="sold-when"><span>{dayOf(sale.at)}</span> <span>{sale.on}</span></span>
    {sale.tx ? <a href={txUrl(sale.tx)} target="_blank" rel="noreferrer" aria-label={`Receipt for ${nameOf(sale.id)}, ${dayOf(sale.at)}`}>Receipt</a> : <span />}
  </>
);

/** One list for each trait, rarest first, and the order when there is one. */
const Traits = memo(function Traits({ picked, sort, onClear }: { picked: Picked; sort: Sort | null; onClear: () => void }) {
  return (
    <>
      {TRAITS.map((t) => (
        <Select key={t} value={picked[t] ?? "any"} onValueChange={(v) => ask({ [askFor(t)]: v === "any" ? null : v })}>
          <SelectTrigger className="shelf-pick" data-on={picked[t] ? "" : undefined} aria-label={picked[t] ? `${t}: ${picked[t]}` : t}><span>{picked[t] ?? t}</span></SelectTrigger>
          <SelectContent className="say-list shelf-list">
            <SelectItem value="any">Any {t.toLowerCase()}</SelectItem>
            {valuesOf(t).map((v) => <SelectItem key={v} value={v}>{v} <small>{countOf(t, v)}</small></SelectItem>)}
          </SelectContent>
        </Select>
      ))}
      {Object.keys(picked).length > 0 && <Button type="button" variant="quiet" onClick={onClear}>Clear</Button>}
      {sort && (
        <Select value={sort} onValueChange={(v) => ask({ sort: v === SORTS[0] ? null : v })}>
          <SelectTrigger className="shelf-pick shelf-order" aria-label={`Order: ${ORDERS[sort]}`}><span>{ORDERS[sort]}</span></SelectTrigger>
          <SelectContent className="say-list shelf-list">{SORTS.map((s) => <SelectItem key={s} value={s}>{ORDERS[s]}</SelectItem>)}</SelectContent>
        </Select>
      )}
    </>
  );
});
