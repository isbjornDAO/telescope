/** The English Wikipedia article on what each story is about. How often people read it is open data, CC0. */
export const ARTICLES: Record<string, string> = {
  ember: "Renewable energy",
  ocf: "Solar power in the United Kingdom",
  emaps: "Wind power in Denmark",
  watttime: "Smart grid",
  pypsa: "Electrical grid",
  trace: "Greenhouse gas emissions",
  openaq: "Air pollution",
  carbonplan: "Carbon offsets and credits",
  fishing: "Overfishing",
  coral: "Coral reef",
  moana: "Marine heatwave",
  forest: "Deforestation",
  rfcx: "Illegal logging",
  restor: "Reforestation",
  species: "Camera trap",
  map: "Polar bear",
  kakapo: "Kākāpō",
  bilby: "Greater bilby",
  spoonbill: "Black-faced spoonbill",
  lynx: "Iberian lynx",
  husk: "Mini-grid",
  ghana: "Marine protected area",
  ecuador: "Mangrove",
  reefseed: "Coral bleaching",
  imazon: "Amazon rainforest",
  breathe: "Low-emission zone",
};

/** Reads in the last seven whole days, and in the seven before. */
export interface Reads { week: number; before: number }

/** How much it rose. A handful of extra readers of a small article is not a wave, so each side gets a few hundred to start with. */
const START = 300;
export const riseOf = ({ week, before }: Reads) => (week + START) / (before + START);

const WEEK = 7;
/** Wikipedia's answer: one line for each day, oldest first. */
export function readsFrom(answer: unknown): Reads {
  const days = (answer as { items?: { views?: unknown }[] }).items ?? [];
  const views = days.map((d) => Number(d.views)).filter(Number.isFinite).slice(-2 * WEEK);
  if (views.length < 2 * WEEK) throw new Error("Two whole weeks are needed");
  const sum = (list: number[]) => list.reduce((all, n) => all + n, 0);
  const [before, week] = [sum(views.slice(0, WEEK)), sum(views.slice(WEEK))];
  if (!before) throw new Error("Nobody read it");
  return { week, before };
}
