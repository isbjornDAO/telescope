"use client";

import Image from "next/image";
import Link from "next/link";
import { Button } from "@/components/ui/button";
import { Over } from "@/components/shop/over";
import { toCard } from "@/components/shop/use-address";
import { useShop, type Item } from "@/components/shop/use-shop";
import { buyState, inCoins, WAIT } from "@/lib/shop";

/** `?thing=mysterious-key` */
const slugOf = (item: Item) => item.name.trim().toLowerCase().replace(/[^a-z0-9]+/g, "-");

const EarnCoins = () => <><Link href="/community">Post once a day</Link> to earn a coin.</>;

/** How many are left, or that it is yours. Nothing while nobody knows. */
const standingOf = ({ available, hasClaimed }: Item) =>
  hasClaimed ? "Yours" : available === null ? "" : available < 1 ? "Sold out" : `${available.toLocaleString("en-GB")} left`;

interface Props {
  /** The item in the address, if any. */
  asked: string | null;
  onOpen: (slug: string) => void;
  onClose: () => void;
}

/** What coins buy: a short row of things, and one of them up close. */
export function WithCoins({ asked, onOpen, onClose }: Props) {
  const { items, failed, again, signedIn, coins, buying, buy } = useShop();
  const item = items.find((i) => slugOf(i) === asked);
  if (!items.length) return null;
  return (
    <section className="shop-coins" aria-labelledby="with-coins">
      <header>
        <h2 id="with-coins">With coins</h2>
        {failed ? <p>This did not load. <Button type="button" variant="link" onClick={again}>Try again</Button></p>
          : coins !== null ? <p className="coins"><b>{coins.toLocaleString("en-GB")}</b> {coins === 1 ? "coin" : "coins"}</p>
          : <p><EarnCoins /></p>}
      </header>
      <ul>
        {items.map((i) => (
          <li key={i.id}>
            <button type="button" className="coin-item" data-thing={slugOf(i)} onClick={() => onOpen(slugOf(i))}>
              <Image src={i.imageUrl} alt="" width={128} height={128} />
              <span><b>{i.name}</b><small>{standingOf(i) || "\u00a0"}</small></span>
              <b>{inCoins(i.xpRequired)}</b>
            </button>
          </li>
        ))}
      </ul>
      {item && (
        <ItemWindow
          item={item}
          signedIn={signedIn}
          coins={coins}
          failed={failed}
          buying={buying === item.id}
          onAgain={again}
          onBuy={async () => { if (await buy(item)) onClose(); }}
          onClose={onClose}
        />
      )}
    </section>
  );
}

interface WindowProps {
  item: Item;
  signedIn: boolean;
  coins: number | null;
  failed: boolean;
  buying: boolean;
  onAgain: () => void;
  onBuy: () => void;
  onClose: () => void;
}

/** One thing up close, with what you would have left. Coins are spent only from here, so a stray tap buys nothing. */
function ItemWindow({ item, signedIn, coins, failed, buying, onAgain, onBuy, onClose }: WindowProps) {
  const { label, can } = buyState(item, signedIn, coins);
  const short = coins !== null && !item.hasClaimed && !!item.available && coins < item.xpRequired;
  return (
    <Over title={item.name} className="item-window" onClose={onClose} onClosed={() => toCard(`[data-thing="${slugOf(item)}"]`)}>
      <Image src={item.imageUrl} alt="" width={480} height={480} />
      <div>
        <p>{item.description}</p>
        <p className="over-price"><b>{short && `${coins.toLocaleString("en-GB")} of `}{inCoins(item.xpRequired)}</b><small>{standingOf(item)}</small></p>
      </div>
      {failed ? (
        <p>This did not load. <Button type="button" variant="link" onClick={onAgain}>Try again</Button></p>
      ) : short ? (
        <div className="coin-way">
          <i aria-hidden="true"><i style={{ width: `${(100 * coins) / item.xpRequired}%` }} /></i>
          <p><EarnCoins /></p>
        </div>
      ) : (can || buying || label === WAIT) && (
        <div className="coin-buy">
          <Button type="button" onClick={onBuy} disabled={buying || !can}>{buying ? WAIT : label}</Button>
          {can && coins !== null && <small>You keep {inCoins(coins - item.xpRequired)}</small>}
        </div>
      )}
    </Over>
  );
}
