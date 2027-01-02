import { NextResponse } from "next/server";
import { isTile } from "@/lib/earth-tiles";

const FROM = "https://gibs.earthdata.nasa.gov/wmts/epsg4326/best/BlueMarble_ShadedRelief_Bathymetry/default/500m";
const YEAR = 31_536_000;

/** One sharp tile of the Earth from NASA. There are 1,050 in all and they never change, so each is fetched once and kept. */
export async function GET(_: Request, { params }: { params: { level: string; row: string; col: string } }) {
  const [level, row, col] = [params.level, params.row, params.col].map((n) => (/^\d{1,2}$/.test(n) ? Number(n) : -1));
  if (!isTile(level, row, col)) return new NextResponse(null, { status: 404 });
  try {
    const tile = await fetch(`${FROM}/${level}/${row}/${col}.jpeg`, { signal: AbortSignal.timeout(8000), next: { revalidate: YEAR } });
    if (!tile.ok) throw new Error(`NASA answered ${tile.status}`);
    return new NextResponse(await tile.arrayBuffer(), {
      headers: { "Content-Type": "image/jpeg", "Cache-Control": `public, max-age=${YEAR}, s-maxage=${YEAR}, immutable` },
    });
  } catch {
    // The map keeps its softer picture, and the next visitor asks again.
    return new NextResponse(null, { status: 502, headers: { "Cache-Control": "no-store" } });
  }
}
