"use client";

import { SignInContext } from "@/components/sign-in/context";
import { Collections } from "@/components/shop/collections";
import { Feature, LastSold } from "@/components/shop/front";
import { WithCoins } from "@/components/shop/item";
import { closeOver, openOver, useAddress } from "@/components/shop/use-address";
import { useMarket } from "@/components/shop/use-market";
import { useStepAside } from "@/components/shop/use-step-aside";

/** The front of the shop: the puppets in the big window, what coins buy and what was sold beside it, and every collection under it. */
export function Shop() {
  const { view, me } = useMarket();
  const address = useAddress();
  const { aside, comeBack, signIn } = useStepAside(me);
  return (
    <SignInContext.Provider value={signIn}>
      <div className="shop">
        <h1 className="sr-only">Shop</h1>
        <div className="shop-front">
          <Feature view={view} />
          <WithCoins
            asked={aside ? null : address.get("thing")}
            onOpen={(slug) => { comeBack(); openOver({ thing: slug }); }}
            onClose={() => closeOver({ thing: null })}
          />
          <LastSold view={view} />
        </div>
        <Collections />
      </div>
    </SignInContext.Provider>
  );
}
