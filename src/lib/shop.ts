/** What the shop has always sold. Shown at once, and put in the database the first time somebody buys one. */
export interface Good {
  id: string;
  name: string;
  description: string;
  imageUrl: string;
  nftCollectionUrl: string;
  /** Its price in coins. The database column has this older name. */
  xpRequired: number;
  totalAvailable: number;
}

export const GOODS: Good[] = [
  { id: "7e1e5c09e0000000000000a1", name: "Puppet", description: "One of 1,000 Isbjorn puppets.", imageUrl: "/puppets/puppet-shop.png", nftCollectionUrl: "https://salvor.io/collections/0xc1a5507194a1e70c35678f53c48c3934abbcc140", xpRequired: 10, totalAvailable: 50 },
  { id: "7e1e5c09e0000000000000a2", name: "Mysterious Key", description: "Nobody knows what it opens.", imageUrl: "/shop/mysterious-key.png", nftCollectionUrl: "", xpRequired: 100, totalAvailable: 1 },
];

/** The database wins where it has the same thing, by name. */
export const missingGoods = (names: string[]) => GOODS.filter((g) => !names.some((n) => n.trim().toLowerCase() === g.name.toLowerCase()));

export const WAIT = "One moment…";

/**
 * What stands between you and the thing, and whether it can be bought. `available` is null until the shop has counted,
 * `coins` is null until yours are counted, or when nobody is signed in.
 */
export function buyState(good: { xpRequired: number; available: number | null; hasClaimed: boolean }, signedIn: boolean, coins: number | null) {
  if (good.hasClaimed) return { label: "Yours", can: false };
  if (good.available !== null && good.available < 1) return { label: "Sold out", can: false };
  if (good.available === null) return { label: WAIT, can: false };
  if (!signedIn) return { label: "Sign in to buy", can: true };
  if (coins === null) return { label: WAIT, can: false };
  const short = good.xpRequired - coins;
  return short > 0 ? { label: `${short.toLocaleString("en-GB")} more to go`, can: false } : { label: "Buy", can: true };
}

export const inCoins = (n: number) => `${n.toLocaleString("en-GB")} ${n === 1 ? "coin" : "coins"}`;
