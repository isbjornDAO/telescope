/**
 * People we admire, and the shop that they or their own organisation runs. Each shop was opened on `SHOPS_CHECKED`
 * and sold what is named here. None of them was asked and none works with Telescope, so the page says so:
 * no picture, no logo, no quote.
 */
export interface Conservationist {
  name: string;
  who: string;
  sells: string;
  shop: string;
  emoji: string;
  topic: "wildlife" | "oceans" | "forests";
}

export const SHOPS_CHECKED = "2027-01-03";

export const CONSERVATIONISTS: Conservationist[] = [
  { name: "Jane Goodall", who: "Studied wild chimpanzees and founded the Jane Goodall Institute", sells: "Organic T-shirt, Roots & Shoots hoodie", shop: "https://shop.janegoodall.org/jgi/category/apparel", emoji: "🐒", topic: "forests" },
  { name: "The Irwins", who: "Wildlife keepers at Australia Zoo", sells: "Khaki shirt, Wildlife Warrior T-shirt", shop: "https://shop.australiazoo.com.au/", emoji: "🐊", topic: "wildlife" },
  { name: "Dian Fossey", who: "Lived beside mountain gorillas in Rwanda to protect them", sells: "Karisoke hoodie, hat, tote bag", shop: "https://store.gorillafund.org/collections/shop-all", emoji: "🦍", topic: "forests" },
  { name: "Peter Burling and Blair Tuke", who: "New Zealand sailors who founded Live Ocean", sells: "Cap, T-shirt, crew jumper", shop: "https://liveocean.org/gear-up/", emoji: "⛵", topic: "oceans" },
  { name: "Lewis Pugh", who: "Swims the coldest seas to get them protected", sells: "Shark Swim T-shirt, raglan hoodie", shop: "https://www.lewispugh.com/lpf-shop", emoji: "🏊", topic: "oceans" },
  { name: "Polar Bears International", who: "Scientists who work only for polar bears", sells: "T-shirt, jumper, tote bag", shop: "https://shop.polarbearsinternational.org/collections/impact-for-polar-bears-gear", emoji: "🐻‍❄️", topic: "wildlife" },
];
