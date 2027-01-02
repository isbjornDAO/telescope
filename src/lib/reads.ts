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
interface Page { title: string; pageviews?: Record<string, number | null> }

/** Wikipedia's answer, by story: reads of each article by day. Days not counted yet are empty, and a story without two whole weeks is left out. */
export function readsFrom(answer: unknown): Record<string, Reads> {
  const pages = (answer as { query?: { pages?: Page[] } }).query?.pages ?? [];
  const sum = (list: number[]) => list.reduce((all, n) => all + n, 0);
  return Object.fromEntries(
    Object.entries(ARTICLES).flatMap(([id, title]) => {
      const days = Object.entries(pages.find((p) => p.title === title)?.pageviews ?? {}).sort(([a], [b]) => a.localeCompare(b));
      const views = days.flatMap(([, n]) => n ?? []).slice(-2 * WEEK);
      const [before, week] = [sum(views.slice(0, WEEK)), sum(views.slice(WEEK))];
      return views.length === 2 * WEEK && before ? [[id, { week, before }]] : [];
    })
  );
}
