"use client";

import Image from "next/image";
import Link from "next/link";
import type { ReactNode } from "react";
import { OrgTick } from "@/components/organisation/confirmed";
import { Money, Picture } from "@/components/shop/puppet";
import { SUPPLY } from "@/lib/market/config";
import { nameOf } from "@/lib/market/puppets";
import { numbersOf } from "@/lib/market/read";
import type { MarketView } from "@/lib/market/types";
import { dayOf } from "@/lib/shelf";

/** Isbjorn among the organisations. */
export const ISBJORN_ORG = "map";

/** The numbers of a collection: the word above, the number under it. A dash holds the place of one that did not load. */
export const Facts = ({ of }: { of: [label: string, value: ReactNode][] }) => (
  <dl className="shop-facts">
    {of.map(([label, value]) => <div key={label}><dt>{label}</dt><dd>{value || <span aria-label="Not known yet">–</span>}</dd></div>)}
  </dl>
);

/** The big window: the puppets, and what they go for. */
export function Feature({ view }: { view: MarketView }) {
  const { from, lastSale, owners } = numbersOf(view);
  const price = from ?? lastSale;
  return (
    <Link href="/shop/puppets" className="shop-feature">
      <Image src="/shop/puppets.webp" alt="" fill priority sizes="(min-width: 1024px) 800px, 100vw" />
      <span className="feature-name"><b>Puppets <OrgTick id={ISBJORN_ORG} size={20} /></b>By Isbjorn</span>
      <Facts
        of={[
          [from ? "From" : "Last sale", price && <Money wei={price.price} usd={view.usd} />],
          ["Items", <b key="items">{SUPPLY.toLocaleString("en-GB")}</b>],
          ["Owners", owners && <b>{owners}</b>],
        ]}
      />
    </Link>
  );
}

/** What puppets really went for, newest first. */
export function LastSold({ view }: { view: MarketView }) {
  return (
    <section className="shop-side" aria-labelledby="last-sold">
      <header>
        <h2 id="last-sold">Last sold</h2>
        <Link href="/shop/puppets?show=sold" className="more-link">See all {view.sales.length}</Link>
      </header>
      <ul>
        {view.sales.slice(0, 3).map((s) => (
          <li key={`${s.id} ${s.at}`}>
            <Link href={`/shop/puppets?puppet=${s.id}`} className="side-row">
              <Picture id={s.id} />
              <span><b>{nameOf(s.id)}</b><small>{dayOf(s.at)}</small></span>
              <span className="side-price"><Money wei={s.price} usd={view.usd} /></span>
            </Link>
          </li>
        ))}
      </ul>
    </section>
  );
}
