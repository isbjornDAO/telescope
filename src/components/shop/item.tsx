"use client";

import Image from "next/image";
import { Button, buttonVariants } from "@/components/ui/button";
import { Dialog, DialogContent, DialogDescription, DialogTitle } from "@/components/ui/dialog";
import type { Item } from "@/components/shop/use-shop";
import { buyState, inCoins } from "@/lib/shop";

/** One thing on the shelf. A tap opens it. */
export function ItemTile({ item, onOpen }: { item: Item; onOpen: () => void }) {
  return (
    <button type="button" className="shop-item" onClick={onOpen}>
      <Image src={item.imageUrl} alt="" width={480} height={480} />
      <span className="shop-line"><b>{item.name}</b><b>{inCoins(item.xpRequired)}</b></span>
      <small>{item.hasClaimed ? "Yours" : item.available < 1 ? "Sold out" : `${item.available.toLocaleString("en-GB")} left`}</small>
    </button>
  );
}

interface WindowProps {
  item: Item;
  signedIn: boolean;
  coins: number | null;
  buying: boolean;
  onBuy: () => void;
  onClose: () => void;
}

/** One thing up close, with what you would have left. Coins are spent only from here, so a stray tap buys nothing. */
export function ItemWindow({ item, signedIn, coins, buying, onBuy, onClose }: WindowProps) {
  const { label, can } = buyState(item, signedIn, coins);
  return (
    <Dialog open onOpenChange={(on) => !on && onClose()}>
      <DialogContent className="happening shop-window">
        <Image src={item.imageUrl} alt="" width={480} height={480} />
        <div className="shop-line"><DialogTitle>{item.name}</DialogTitle><b>{inCoins(item.xpRequired)}</b></div>
        <DialogDescription>{item.description}</DialogDescription>
        <div className="shop-line">
          <Button type="button" onClick={onBuy} disabled={buying || !can}>{buying ? "One moment…" : label}</Button>
          <small>{can && coins !== null ? `You keep ${inCoins(coins - item.xpRequired)}` : `${item.available} of ${item.totalAvailable} left`}</small>
        </div>
        {/^https:/.test(item.nftCollectionUrl) && <a href={item.nftCollectionUrl} target="_blank" rel="noreferrer" className={buttonVariants({ variant: "link" })}>See the collection</a>}
      </DialogContent>
    </Dialog>
  );
}
