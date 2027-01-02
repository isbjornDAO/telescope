/**
 * What the telescope sees for each story: a real satellite photo.
 * Copernicus Sentinel-2, 10 m per pixel, free and open licence. Brightness and
 * contrast are adjusted; nothing is added or removed. `date` is the day it was taken.
 */
export interface Sighting {
  what: string;
  date: string;
  /** Where the photo was taken: latitude, longitude. */
  point: [lat: number, lon: number];
}

export const SIGHTINGS: Record<string, Sighting> = {
  ember: { what: "Bhadla Solar Park, India", date: "2025-12-30", point: [27.49, 71.96] },
  ocf: { what: "Thames Estuary, England", date: "2026-04-07", point: [51.6, 1.1] },
  emaps: { what: "Copenhagen and the Øresund", date: "2026-05-25", point: [55.62, 12.72] },
  watttime: { what: "Salt ponds, San Francisco Bay", date: "2025-06-17", point: [37.5, -122.07] },
  pypsa: { what: "Wadden Sea islands, Germany", date: "2026-05-26", point: [53.7, 7.35] },
  trace: { what: "Port of Rotterdam, Netherlands", date: "2025-04-04", point: [51.95, 4.1] },
  openaq: { what: "Patna on the Ganges, India", date: "2024-03-17", point: [25.65, 85.17] },
  carbonplan: { what: "Forests around Mount Shasta, California", date: "2025-10-18", point: [41.41, -122.19] },
  fishing: { what: "Banc d'Arguin, Mauritania", date: "2026-03-27", point: [19.85, -16.47] },
  coral: { what: "Great Barrier Reef, Australia", date: "2024-08-19", point: [-20.04, 150.14] },
  moana: { what: "Marlborough Sounds, Aotearoa New Zealand", date: "2025-03-28", point: [-41.12, 174.05] },
  forest: { what: "Cleared forest in Rondônia, Brazil", date: "2025-07-03", point: [-9.9, -63.3] },
  rfcx: { what: "A river bend in the western Amazon, Brazil", date: "2025-07-14", point: [-6.12, -67.87] },
  restor: { what: "Dry forest coast, Guanacaste, Costa Rica", date: "2025-02-26", point: [10.85, -85.61] },
  species: { what: "Okavango Delta, Botswana", date: "2024-08-17", point: [-19.35, 22.85] },
  kakapo: { what: "Whenua Hou, a kākāpō island, New Zealand", date: "2022-02-23", point: [-46.775, 167.6] },
  bilby: { what: "Salt lakes at Newhaven, central Australia", date: "2025-09-17", point: [-22.89, 131.125] },
  spoonbill: { what: "Deep Bay and Mai Po, Hong Kong", date: "2026-01-13", point: [22.485, 113.99] },
  lynx: { what: "Dunes and marshes of Doñana, Spain", date: "2026-03-31", point: [36.9, -6.38] },
  husk: { what: "The Benue River near Rukubi, Nigeria", date: "2026-12-16", point: [7.92, 8.3] },
  ghana: { what: "The coast by Cape Three Points, Ghana", date: "2026-04-30", point: [4.76, -1.963] },
  ecuador: { what: "Mangroves in the Gulf of Guayaquil, Ecuador", date: "2019-08-20", point: [-2.45, -79.85] },
  reefseed: { what: "South Malé Atoll, Maldives", date: "2026-01-25", point: [3.95, 73.45] },
  imazon: { what: "Anavilhanas, islands in the Rio Negro, Brazil", date: "2023-09-27", point: [-2.6, -60.8] },
  breathe: { what: "Warsaw on the Vistula, Poland", date: "2026-07-30", point: [52.235, 20.967] },
  map: { what: "Ice breaking up at Churchill, Hudson Bay", date: "2026-06-23", point: [58.85, -93.9] },
  // Not stories: the Arctic meetings on the calendar open with these.
  svalbard: { what: "Kongsfjorden by Ny-Ålesund, Svalbard", date: "2025-08-31", point: [78.95, 12.1] },
  disko: { what: "Ilulissat Icefjord, Greenland", date: "2026-07-29", point: [69.17, -50.9] },
};

/** 1600 x 1000. */
export const satUrl = (id: string) => `/sat/${id}.webp`;
/** 480 x 300, for a small picture: a row, a list, a still. */
export const satThumb = (id: string) => `/sat/small/${id}.webp`;

export function sightingDate(sighting: Sighting): string {
  return new Date(`${sighting.date}T00:00:00Z`).toLocaleDateString("en-GB", {
    day: "numeric",
    month: "short",
    year: "numeric",
    timeZone: "UTC",
  });
}
