import data from "./places.json";

/** Made by scripts/places.py. All of it is free Copernicus data. */
const PLACES = data as { scenes: Record<string, string>; relief: Record<string, number>; series: Record<string, string[]>; landDay: Record<string, string> };

/** The whole satellite photo a story's picture was cut from: about 110 km wide, 10 m per pixel, read a piece at a time. */
export const sceneUrl = (id: string): string | undefined =>
  PLACES.scenes[id] && `https://sentinel-cogs.s3.us-west-2.amazonaws.com/${PLACES.scenes[id]}TCI.tif`;

/** The same place on several days, oldest first. Empty when there is no timelapse. */
export const seriesOf = (id: string): { date: string; url: string }[] =>
  (PLACES.series[id] ?? []).map((date) => ({ date, url: `/sat/series/${id}-${date}.webp` }));

/** The stories that have a timelapse. */
export const WITH_SERIES = Object.keys(PLACES.series);

/** Metres between the lowest and highest ground in the 32 km around a story. */
export const reliefOf = (id: string): number => PLACES.relief[id] ?? 0;
export const LANDSCAPE_KM = 32;

/** How much to stretch the heights so the land can be read, and never so much that flat ground looks like mountains. */
export function stretchOf(relief: number): number {
  if (relief <= 0) return 1;
  return Math.round(Math.min(20, Math.max(1.5, 2600 / relief)) * 2) / 2;
}

/** The day the landscape's photo was taken. Usually the story's own photo, but not always. */
export const landDay = (id: string): string => PLACES.landDay[id];
