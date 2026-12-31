/** The boards Telescope offers. Missing ones are created the first time boards are read. */
export const FORUM_BOARDS = [
  { name: "gen", title: "General", description: "Anything about climate and making things better" },
  { name: "energy", title: "Energy", description: "Solar, wind, grids, storage and using less" },
  { name: "oceans", title: "Oceans", description: "Reefs, fishing, sea ice and warming water" },
  { name: "forests", title: "Forests & Land", description: "Restoration, soil, farming and land use" },
  { name: "air", title: "Air & Carbon", description: "Emissions, air quality and carbon removal" },
  { name: "wildlife", title: "Wildlife", description: "Polar bears, habitats and keeping species around" },
  { name: "tech", title: "Tech & Data", description: "Open tools, sensors, models and code for climate" },
  { name: "gov", title: "Policy & Governance", description: "Rules, funding and how communities decide" },
  { name: "avax_art", title: "Artwork", description: "Share art about the living world" },
  { name: "bridge", title: "Newcomers", description: "Just arrived? Ask anything" },
  { name: "b", title: "Random", description: "Off-topic" },
];

/** Boards from the blockchain era. Not offered any more; their threads stay readable. */
export const RETIRED = new Set([
  "defi", "nft", "game", "rwa", "inst", "price", "meme",
  "drama", "sec", "adopt", "dev", "eco", "reg",
]);

export function missingBoards(existing: string[]) {
  return FORUM_BOARDS.filter((b) => !existing.includes(b.name));
}

/** What to call a board on the page. The oldest rows in the database have no title of their own. */
export const boardTitle = (board: { name: string; title?: string | null }) => FORUM_BOARDS.find((b) => b.name === board.name)?.title ?? board.title ?? board.name;

/** Drop retired boards, use the current titles, and keep the order above. Boards added by admins go last. */
export function presentBoards<T extends { name: string; title: string | null; description: string | null }>(rows: T[]) {
  const order = new Map(FORUM_BOARDS.map((b, i) => [b.name, i]));
  return rows
    .filter((r) => !RETIRED.has(r.name))
    .map((r) => ({ ...r, title: boardTitle(r), description: FORUM_BOARDS.find((b) => b.name === r.name)?.description ?? r.description ?? "" }))
    .sort((a, b) => (order.get(a.name) ?? 99) - (order.get(b.name) ?? 99));
}
