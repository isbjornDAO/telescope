"use client";

import { useCallback, useEffect, useMemo, useState } from "react";
import { useQueryClient } from "@tanstack/react-query";
import { SignInContext, useSignIn } from "@/components/sign-in/context";
import { Front } from "@/components/shop/front";
import { WithCoins } from "@/components/shop/item";
import { PuppetWindow } from "@/components/shop/puppet-window";
import { Shelf } from "@/components/shop/shelf";
import { AnyOffer } from "@/components/shop/trade";
import { ask, closeOver, openOver, toShelf, useAddress } from "@/components/shop/use-address";
import { MARKET_KEY, useMarket } from "@/components/shop/use-market";
import { useShelf } from "@/components/shop/use-shelf";
import { isPuppet } from "@/lib/market/puppets";
import { askFor, lastSales, pricesOf } from "@/lib/shelf";

/** The shop: a window with three puppets, what coins buy, and all 1,000. `open` is whether people can trade, known before the market answers. */
export function Shop({ open }: { open: boolean }) {
  const { view, loading, me, mine } = useMarket();
  const queries = useQueryClient();
  const address = useAddress();
  const prices = useMemo(() => pricesOf(view), [view]);
  const last = useMemo(() => lastSales(view), [view]);
  const waiting = loading && open;
  const shelf = useShelf(address, view, prices, mine, waiting);
  const [offering, setOffering] = useState(false);
  const { aside, comeBack, signIn } = useStepAside(me);

  const asked = Number(address.get("puppet"));
  const openPuppet = useCallback((id: number) => { comeBack(); openOver({ puppet: id }); }, [comeBack]);

  return (
    <SignInContext.Provider value={signIn}>
      <div className="shop">
        <h1 className="sr-only">Shop</h1>
        <Front
          view={view}
          prices={prices}
          waiting={waiting}
          open={loading ? open : view.open}
          silent={!loading && !view.checkedAt}
          owner={mine.length > 0}
          onOpen={openPuppet}
          onOffer={() => { comeBack(); setOffering(true); }}
          onSell={() => { ask({ show: "yours" }); toShelf(); }}
          onAgain={() => void queries.invalidateQueries({ queryKey: MARKET_KEY })}
        />
        <WithCoins
          asked={aside ? null : address.get("thing")}
          onOpen={(slug) => { comeBack(); openOver({ thing: slug }); }}
          onClose={() => closeOver({ thing: null })}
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

/** The sign-in window opens on its own, not under one of ours. What was open comes back once somebody has signed in. */
function useStepAside(me: string | null) {
  const signIn = useSignIn();
  const [aside, setAside] = useState(false);
  useEffect(() => { if (me) setAside(false); }, [me]);
  const comeBack = useCallback(() => setAside(false), []);
  return { aside, comeBack, signIn: useMemo(() => ({ ...signIn, open: () => { setAside(true); signIn.open(); } }), [signIn]) };
}
