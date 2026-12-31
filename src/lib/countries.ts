import list from "./countries.json";

/** Every country and the middle of it, for the map. Made by hand-run script from Natural Earth, which is in the public domain. */
export const COUNTRIES = list as unknown as Record<string, [lat: number, lon: number]>;
export const isCountry = (v: unknown): v is string => typeof v === "string" && Object.prototype.hasOwnProperty.call(COUNTRIES, v);
