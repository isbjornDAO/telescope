import { SIGHTINGS, satUrl, sightingDate } from "@/lib/sightings";
import { cardOf, type Collection, type Maker, type Piece } from ".";

/**
 * Collections that show what a full shop looks like. The projects are made up, plainly so, and every card says Example.
 * They have no prices, and show only off the live site while no project has made a real one: see store.ts.
 *
 * The pictures were drawn for this. "Warm years" are NASA's own numbers and "From above" are real satellite photos.
 */
const drawn = (set: string, names: string[], from?: string): Piece[] => names.map((name, i) => ({ name, picture: `/shop/examples/${set}-${i + 1}.webp`, from }));
const seen = (ids: string[]): Piece[] =>
  ids.map((id) => ({ name: SIGHTINGS[id].what, picture: satUrl(id), from: `${sightingDate(SIGHTINGS[id])}. Contains modified Copernicus Sentinel data.` }));

const example = (slug: string, name: string, line: string, by: Maker, cover: string, pieces: Piece[]): Collection => {
  const all = { slug, name, line, cover, by, pieces, status: "shown" as const, example: true as const, yours: false, checks: false };
  return { ...all, ...cardOf(all) };
};

export const EXAMPLES: Collection[] = [
  example(
    "reef-garden", "Reef garden", "Twelve corals that will never bleach.",
    { name: "Captain Kelp's Reef Club", topic: "oceans", emoji: "🪸" }, "/shop/examples/reef.webp",
    drawn("reef", ["Ember", "Rosy", "Honeypot", "Plum", "Minty", "Blush", "Bluebell", "Custard", "Lagoon", "Bubblegum", "Toffee", "Frost"])
  ),
  example(
    "old-trees", "Old trees", "One ring for every year it stood.",
    { name: "The Tree Library", topic: "forests", emoji: "🌳" }, "/shop/examples/trees.webp",
    drawn("trees", ["Oak", "Ash", "Larch", "Birch", "Yew", "Pine", "Elm", "Lime", "Cedar", "Aspen", "Walnut", "Spruce"])
  ),
  example(
    "northern-lights", "Northern lights", "Twelve nights without a sunrise.",
    { name: "Polar Night Radio", topic: "energy", emoji: "📻" }, "/shop/examples/lights.webp",
    drawn("lights", Array.from({ length: 12 }, (_, i) => `Night ${i + 1}`))
  ),
  example(
    "warm-years", "Warm years", "Ten stripes for ten years. Blue is cold, red is warm.",
    { name: "Thermometer Club", topic: "air", emoji: "🌡️" }, "/shop/examples/years.webp",
    drawn("years", Array.from({ length: 12 }, (_, i) => `${1910 + i * 10}s`), "Global temperature by NASA GISTEMP, after Ed Hawkins’ warming stripes.")
  ),
  example(
    "iggy-stickers", "Iggy stickers", "For laptops, helmets and lunch boxes.",
    { name: "Iggy's Print Shop", topic: "wildlife", emoji: "🐻‍❄️" }, "/shop/examples/stickers.webp",
    drawn("stickers", ["Graduate", "Snow bear", "Nap", "Snowball", "Scarf", "Quiet"])
  ),
  example("from-above", "From above", "Real places, seen by satellite.", { name: "Moss Atlas", topic: "tech", emoji: "🛰️" }, satUrl("moana"), seen(["moana", "coral", "map", "ocf", "species", "pypsa"])),
];
