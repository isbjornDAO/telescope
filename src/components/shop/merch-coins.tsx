"use client";

import Image from "next/image";
import Link from "next/link";
import { useShop } from "@/components/shop/use-shop";
import { MERCH, towards } from "@/lib/merch";
import { inCoins } from "@/lib/shop";

/** What coins will get you, and how close you are. Nothing can be redeemed until somebody pays for the merch. */
export function MerchCoins() {
  const { coins } = useShop();
  return (
    <section className="merch-coins" aria-labelledby="merch-coins">
      <header>
        <h2 id="merch-coins">Merch for coins</h2>
        <p>Opens once merch is funded</p>
      </header>
      <ul>
        {MERCH.flatMap(({ id, name, picture, coins: price }) => price === null ? [] : [(
          <li key={id}>
            <Image src={picture} alt="" width={128} height={128} />
            <span><b>{name}</b><small>{inCoins(price)}</small></span>
            {coins !== null && <i aria-hidden="true"><i style={{ width: `${towards(coins, price)}%` }} /></i>}
          </li>
        )])}
      </ul>
      <p>
        {coins !== null && <>You have <b>{inCoins(coins)}</b>. </>}
        <Link href="/community">Post once a day</Link> to earn a coin. Coins are only earned here, never bought, sold or cashed out.
      </p>
    </section>
  );
}
