"use client";

import { useState } from "react";
import Link from "next/link";
import { ItemTile, ItemWindow } from "@/components/shop/item";
import { useShop } from "@/components/shop/use-shop";

export default function ShopPage() {
  const { items, signedIn, coins, buying, buy } = useShop();
  const [open, setOpen] = useState<string | null>(null);
  const item = items.find((i) => i.id === open);

  return (
    <div>
      <h1 className="sr-only">Shop</h1>
      <div className="page-bar">
        <p>Earn a coin each day you post. <Link href="/community">Go to Community</Link></p>
        {coins !== null && <p className="coins"><b>{coins.toLocaleString("en-GB")}</b> {coins === 1 ? "coin" : "coins"}</p>}
      </div>
      <ul className="shop-items">
        {items.map((i) => <li key={i.id}><ItemTile item={i} onOpen={() => setOpen(i.id)} /></li>)}
      </ul>
      {item && (
        <ItemWindow
          item={item}
          signedIn={signedIn}
          coins={coins}
          buying={buying === item.id}
          onBuy={async () => {
            // The sign-in window opens on its own, not under this one.
            if (!signedIn) setOpen(null);
            if (await buy(item)) setOpen(null);
          }}
          onClose={() => setOpen(null)}
        />
      )}
    </div>
  );
}
