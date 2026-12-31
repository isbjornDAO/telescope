import { z } from "zod";
import { WorldError } from "@/lib/world/errors";

/** Routescan's free API needs no key. In return a page that uses it says so: see the badges on a profile. */
const API = "https://api.routescan.io/v2/network/mainnet/evm/43114/etherscan/api";
const Answer = z.object({ message: z.string().optional(), result: z.array(z.object({ timeStamp: z.coerce.number().int().positive() })) });

/** When this wallet's first transaction on Avalanche was, or null if it has none. Throws when nobody can say. */
export async function firstOnAvalanche(address: string): Promise<Date | null> {
  const query = new URLSearchParams({ module: "account", action: "txlist", address, startblock: "0", endblock: "999999999", page: "1", offset: "1", sort: "asc" });
  try {
    const res = await fetch(`${API}?${query}`, { cache: "no-store", signal: AbortSignal.timeout(8_000) });
    if (!res.ok) throw new Error(`Routescan answered ${res.status}`);
    const { message, result } = Answer.parse(await res.json());
    if (result.length) return new Date(result[0].timeStamp * 1000);
    if (/no transactions found/i.test(message ?? "")) return null;
    throw new Error(`Routescan answered: ${message}`);
  } catch (error) {
    console.error("Wallet age not found", error);
    throw new WorldError("We could not check your wallet just now. Try again in a minute.", 503);
  }
}
