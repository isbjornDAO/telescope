"use client";

import { SignInContext } from "@/components/sign-in/context";
import { Collections } from "@/components/shop/collections";
import { Feature, LastSold } from "@/components/shop/front";
import { WithCoins } from "@/components/shop/item";
import { Merch } from "@/components/shop/merch";
import { MerchCoins } from "@/components/shop/merch-coins";
import { TheirShops } from "@/components/shop/their-shops";
import { closeOver, openOver, useAddress } from "@/components/shop/use-address";
import { useMarket } from "@/components/shop/use-market";
import { useStepAside } from "@/components/shop/use-step-aside";

/** The front of the shop: merch first, then other people's own shops, then what there is to collect. */
export function Shop() {
  const { view, me } = useMarket();
  const address = useAddress();
  const { aside, comeBack, signIn } = useStepAside(me);
  return (
    <SignInContext.Provider value={signIn}>
      <div className="shop">
        <Merch
          asked={aside ? null : address.get("merch")}
          onOpen={(merch) => { comeBack(); openOver({ merch }); }}
          onClose={() => closeOver({ merch: null })}
        />
        <MerchCoins />
        <TheirShops />
        <section aria-labelledby="collect">
          <h2 id="collect">To collect</h2>
          <div className="shop-front">
            <Feature view={view} />
            <WithCoins
              asked={aside ? null : address.get("thing")}
              onOpen={(slug) => { comeBack(); openOver({ thing: slug }); }}
              onClose={() => closeOver({ thing: null })}
            />
            <LastSold view={view} />
          </div>
        </section>
        <Collections />
      </div>
    </SignInContext.Provider>
  );
}
