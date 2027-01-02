"use client";

import Image from "next/image";
import Link from "next/link";
import type { ReactNode } from "react";
import { OrgTick } from "@/components/organisation/confirmed";
import { Money, Picture } from "@/components/shop/puppet";
import { buttonVariants } from "@/components/ui/button";
import { SUPPLY } from "@/lib/market/config";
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

/** The big window: the puppets, what they go for, and the way to all of them. */
export function Feature({ view }: { view: MarketView }) {
  const { from, lastSale, owners } = numbersOf(view);
  const price = from ?? lastSale;
  const facts: [string, ReactNode][] = [
    [from ? "From" : "Last sale", price && <Money wei={price.price} usd={view.usd} />],
    ["Items", <b key="items">{SUPPLY.toLocaleString("en-GB")}</b>],
    ["Owners", owners && <b>{owners}</b>],
  ];
  return (
    <Link href="/shop/puppets" className="shop-feature">
      <Image src="/shop/puppets.webp" alt="" fill priority sizes="(min-width: 1296px) 1200px, 100vw" />
      <span className="feature-name"><b>Puppets <OrgTick id={ISBJORN_ORG} size={20} /></b>By Isbjorn</span>
      {/* Over the picture a number nobody knows yet is left out: a dash there reads as broken. */}
      <Facts of={facts.filter(([, value]) => value)} />
      <span className={buttonVariants()}>See all {SUPPLY.toLocaleString("en-GB")}</span>
    </Link>
  );
}

/** How many of the last sales stand on the front. A phone swipes through all of them, a computer shows the first row. */
const ON_FRONT = 12;

/** What puppets really went for, newest first: a shelf to swipe along. */
export function LastSold({ view }: { view: MarketView }) {
  return (
    <section className="shop-shelf" aria-labelledby="last-sold">
      <header>
        <h2 id="last-sold">Last sold</h2>
        <Link href="/shop/puppets?show=sold" className={buttonVariants({ variant: "plain", size: "sm" })}>See all {view.sales.length}</Link>
      </header>
      <ul className="shop-rail">
        {view.sales.slice(0, ON_FRONT).map((s) => (
          <li key={`${s.id} ${s.at}`}>
            <Link href={`/shop/puppets?puppet=${s.id}`} className="puppet">
              <Picture id={s.id} />
              <b>#{s.id}</b>
              <span><Money wei={s.price} usd={view.usd} /></span>
              <small>{dayOf(s.at)}</small>
            </Link>
          </li>
        ))}
      </ul>
    </section>
  );
}
