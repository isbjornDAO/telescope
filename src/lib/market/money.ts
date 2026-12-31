import { formatEther, parseEther } from "viem";
import { HIGHEST, LOWEST } from "./config";

/** "0.06 AVAX". A price has at most four decimals, and a share of one a little more, so nothing is rounded away. */
export const avax = (wei: string | bigint) => `${Number(formatEther(BigInt(wei))).toLocaleString("en-GB", { maximumFractionDigits: 6 })} AVAX`;

/** "$0.35", or nothing when the rate is not known. */
export function dollars(wei: string | bigint, usd: number | null): string {
  if (!usd) return "";
  const n = Number(formatEther(BigInt(wei))) * usd;
  return n < 0.01 && n > 0 ? "under $0.01" : n.toLocaleString("en-US", { style: "currency", currency: "USD", maximumFractionDigits: n < 1000 ? 2 : 0 });
}

/** What somebody typed as a price, in wei. Null until it is one. */
export function readPrice(typed: string): bigint | null {
  const text = typed.trim().replace(",", ".");
  if (!/^(\d+\.?\d{0,4}|\.\d{1,4})$/.test(text)) return null;
  const wei = parseEther(text);
  return wei >= LOWEST && wei <= HIGHEST ? wei : null;
}
