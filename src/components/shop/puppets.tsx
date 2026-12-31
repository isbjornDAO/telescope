"use client";

import { useCallback, useMemo, useState, type ReactNode } from "react";
import Image from "next/image";
import Link from "next/link";
import { useQueryClient } from "@tanstack/react-query";
import { Mark } from "@/components/mark";
import { OrgTick } from "@/components/organisation/confirmed";
import { Profile } from "@/components/profile/layout";
import { Facts, ISBJORN_ORG } from "@/components/shop/front";
import { Money } from "@/components/shop/puppet";
import { PuppetWindow } from "@/components/shop/puppet-window";
import { Shelf } from "@/components/shop/shelf";
import { AnyOffer } from "@/components/shop/trade";
import { ask, closeOver, openOver, toShelf, useAddress } from "@/components/shop/use-address";
import { MARKET_KEY, useAsleep, useMarket } from "@/components/shop/use-market";
import { useShelf } from "@/components/shop/use-shelf";
import { useStepAside } from "@/components/shop/use-step-aside";
import { SignInContext } from "@/components/sign-in/context";
import { Button } from "@/components/ui/button";
import { SUPPLY } from "@/lib/market/config";
import { avax } from "@/lib/market/money";
import { isPuppet } from "@/lib/market/puppets";
import { numbersOf, offersTrades } from "@/lib/market/read";
import { askFor, lastSales, pricesOf } from "@/lib/shelf";

/** The puppets' own page: what they go for, the one thing to press, and all 1,000. `open` is whether people can trade, known before the market answers. */
export function Puppets({ open }: { open: boolean }) {
  const { view, loading, me, mine } = useMarket();
  const queries = useQueryClient();
  const address = useAddress();
  const prices = useMemo(() => pricesOf(view), [view]);
  const last = useMemo(() => lastSales(view), [view]);
  const waiting = loading && open;
  const shelf = useShelf(address, view, prices, me, mine, waiting, useAsleep(view, me).length > 0);
  const [offering, setOffering] = useState(false);
  const { aside, comeBack, signIn } = useStepAside(me);

  const asked = Number(address.get("puppet"));
  const openPuppet = useCallback((id: number) => { comeBack(); openOver({ puppet: id }); }, [comeBack]);
  const offer = () => { comeBack(); setOffering(true); };

  const { from, topOffer, lastSale, owners, forSale } = numbersOf(view);
  const cheapest = Array.from(prices.keys())[0];
  const facts: [string, ReactNode][] = [
    ["Lowest price", from && <Money wei={from.price} usd={view.usd} />],
    ["Top offer", topOffer && <Money wei={topOffer.price} usd={view.usd} />],
    ["Last sale", lastSale && <Money wei={lastSale.price} usd={view.usd} />],
    ["For sale", forSale > 0 && <b>{forSale}</b>],
    ["Items", <b key="items">{SUPPLY.toLocaleString("en-GB")}</b>],
    ["Owners", owners && <b>{owners}</b>],
  ];
  return (
    <SignInContext.Provider value={signIn}>
      <div className="shop">
        <Profile
          cover={<Image src="/shop/puppets.webp" alt="" fill priority sizes="(min-width: 1200px) 1200px, 100vw" />}
          face={<Mark title="Puppets" tone="#629df7" src="/puppets/puppet-shop.png" />}
          name="Puppets"
          mark={<OrgTick id={ISBJORN_ORG} size={20} />}
          line={<>By <Link href={`/organisations/${ISBJORN_ORG}`}>Isbjorn</Link></>}
          actions={
            waiting ? <i className="waiting" aria-hidden="true" /> : offersTrades(view) && (
              <>
                {mine.length > 0 ? <Button type="button" variant="plain" onClick={() => { ask({ show: "yours" }); toShelf(); }}>Sell yours</Button>
                  : from && <Button type="button" variant="plain" onClick={offer}>Make an offer</Button>}
                {from ? <Button type="button" onClick={() => openPuppet(cheapest)}>Buy from {avax(from.price)}</Button>
                  : <Button type="button" onClick={offer}>Make an offer</Button>}
              </>
            )
          }
          foot={
            <>
              <Facts of={facts.filter(([, value]) => value)} />
              {!loading && !view.checkedAt ? <p>Prices did not load. <Button type="button" variant="link" onClick={() => void queries.invalidateQueries({ queryKey: MARKET_KEY })}>Try again</Button></p>
                : !(loading ? open : view.open) && <p>Trading opens soon.</p>}
            </>
          }
        />
        <Shelf shelf={shelf} view={view} me={me} prices={prices} last={last} onOpen={openPuppet} />
        {!aside && isPuppet(asked) && (
          <PuppetWindow
            id={asked}
            view={view}
            me={me}
            list={shelf.list}
            onWalk={(id) => ask({ puppet: id })}
            onTrait={(trait, value) => ask({ puppet: null, show: null, q: null, sort: null, [askFor(trait)]: value })}
            onClose={() => closeOver({ puppet: null })}
          />
        )}
        {!aside && offering && <AnyOffer view={view} me={me} onClose={() => setOffering(false)} />}
      </div>
    </SignInContext.Provider>
  );
}
