import type { NextRequest } from "next/server";
import { handle, noStore, ok } from "@/lib/world/api";
import { WorldError } from "@/lib/world/errors";

/** A route of the shop. What it says is true for a moment only, so nobody keeps it on the way, not even an error. */
export const fresh = <T extends unknown[]>(work: (req: NextRequest, ...rest: T) => Promise<unknown>) => {
  const route = handle<T>(async (req, ...rest) => ok(await work(req, ...rest)));
  return async (req: NextRequest, ...rest: T): Promise<Response> => {
    const res = await route(req, ...rest);
    res.headers.set("Cache-Control", noStore.headers["Cache-Control"]);
    return res;
  };
};

/** What somebody sent, read up to `most` bytes. Nobody signs in here, so nobody gets to fill the server's memory either. */
export async function sent(req: NextRequest, most: number): Promise<unknown> {
  const reader = req.body?.getReader();
  const parts: Uint8Array[] = [];
  let size = 0;
  for (let part = await reader?.read(); part && !part.done; part = await reader!.read()) {
    size += part.value.length;
    if (size > most) {
      void reader!.cancel().catch(() => undefined);
      throw new WorldError("That is too much at once.", 413);
    }
    parts.push(part.value);
  }
  try {
    return JSON.parse(Buffer.concat(parts).toString("utf8"));
  } catch {
    // Not even JSON. Whoever reads it says what is missing.
    return null;
  }
}
