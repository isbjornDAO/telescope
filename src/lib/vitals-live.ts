import { unstable_cache } from "next/cache";
import { co2From, heatFrom, iceFrom, LAST_KNOWN, powerFrom, type Vital, type VitalId } from "./vitals";

const HOUR = 3600;
/** Nobody waits longer than this for somebody else's file. */
const PATIENCE = 8000;

async function ask(url: string): Promise<Response> {
  const res = await fetch(url, { cache: "no-store", signal: AbortSignal.timeout(PATIENCE) });
  if (!res.ok) throw new Error(`${new URL(url).hostname} answered ${res.status}`);
  return res;
}

/**
 * Each one is open data, free to use with the name beside it:
 * - Copernicus (ECMWF) "Climate Pulse", CC BY: a day or two behind.
 * - NSIDC Sea Ice Index, version 4 (doi.org/10.7265/a98x-0f50): a day behind.
 * - NOAA Global Monitoring Laboratory, Mauna Loa: a few days behind.
 * - Carbon Intensity API by NESO, CC BY: every half hour.
 * Only the number is kept, and a source is asked again after `every` seconds. A miss is never kept.
 */
const SOURCES: { id: VitalId; every: number; read: () => Promise<Vital> }[] = [
  { id: "heat", every: 6 * HOUR, read: async () => heatFrom(await (await ask("https://sites.ecmwf.int/data/climatepulse/data/series/era5_daily_series_2t_global.csv")).text()) },
  { id: "ice", every: 6 * HOUR, read: async () => iceFrom(await (await ask("https://noaadata.apps.nsidc.org/NOAA/G02135/north/daily/data/N_seaice_extent_daily_v4.0.csv")).text()) },
  { id: "co2", every: 6 * HOUR, read: async () => co2From(await (await ask("https://gml.noaa.gov/webdata/ccgg/trends/co2/co2_daily_mlo.csv")).text()) },
  { id: "power", every: HOUR / 2, read: async () => powerFrom(await (await ask("https://api.carbonintensity.org.uk/generation")).json()) },
];

/** The four numbers, straight from who measures them. One that does not answer shows what it last said, with that day on it. */
export async function readVitals(): Promise<Vital[]> {
  return Promise.all(
    SOURCES.map(async ({ id, every, read }) => {
      try {
        return await unstable_cache(read, ["vital", id], { revalidate: every })();
      } catch (e) {
        console.warn(`Climate pulse: ${id} did not answer.`, e instanceof Error ? e.message : e);
        return LAST_KNOWN.find((v) => v.id === id)!;
      }
    })
  );
}
