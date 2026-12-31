import { parseEther, type Address } from "viem";

/**
 * Where puppets are traded. Every address is on the Avalanche C-Chain and was
 * read on snowtrace.io on 2026-12-31.
 *
 * Trades settle in Seaport 1.6, OpenSea's open-source exchange contract. A
 * seller signs a price, a buyer pays it, and the contract swaps the two in one
 * step. Telescope keeps the list of prices and never holds a puppet or money.
 */
export const CHAIN_ID = 43114;
/** The 1,000 puppets. */
export const PUPPETS: Address = "0xc1a5507194a1E70C35678f53c48C3934AbbCc140";
export const SUPPLY = 1000;
export const SEAPORT: Address = "0x0000000000000068F116a894984e2DB1123eB395";
/** AVAX in the form an offer needs, so it can wait in the buyer's own wallet. */
export const WAVAX: Address = "0xB31f66AA3C1e785363F0875A1B74E27b85FD66c7";
/** Chainlink's price of one AVAX in US dollars. */
export const AVAX_USD: Address = "0x0A77230d17318075983913bC2145DB16C7366156";
/** Owns the puppets' contract, and the puppets nobody has bought yet. */
export const ISBJORN: Address = "0x099035EcD2f4B87A0eE282Bd41418fC099C7dfb6";

/** How long a price stands, in days. The first is what people get unless they choose. */
export const LISTING_DAYS = [30, 7, 1];
export const OFFER_DAYS = [7, 3, 1];
export const LONGEST_DAYS = 30;

/** Outside these somebody mistyped. */
export const LOWEST = parseEther("0.001");
export const HIGHEST = parseEther("1000000");
/** Prices go in steps of this, so the price shown is always exactly the price paid. */
export const STEP = parseEther("0.0001");
/** How many puppets one signature can put up for sale. Wallets struggle to show more. */
export const AT_ONCE = 50;

export const txUrl = (tx: string) => `https://snowtrace.io/tx/${tx}`;
