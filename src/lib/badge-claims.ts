/** Badges people claim for themselves on their own profile. Safe in the browser: nothing here touches the database. */
export const CLAIMS = ["here", "avalanche"] as const;
export type Claim = (typeof CLAIMS)[number];

const HERE = "Here in ";
const AVALANCHE = "Avalanche since ";

export const isHere = (name: string) => name.startsWith(HERE);
export const isAvalanche = (name: string) => name.startsWith(AVALANCHE);
/** The year a wallet first used Avalanche. A profile says "Here since" that year, so it is not shown again as a badge. */
export const avalancheYear = (names: string[]) => names.find(isAvalanche)?.slice(AVALANCHE.length);

const day = (at: Date, options: Intl.DateTimeFormatOptions) => at.toLocaleDateString("en-GB", { timeZone: "UTC", ...options });

/** One for each month. It can only be claimed during that month, so it shows when somebody was around. */
export function hereBadge(now = new Date()) {
  const month = day(now, { month: "long", year: "numeric" });
  return { name: HERE + month, description: `Was on Telescope in ${month}`, icon: "📍", rarity: "Common" };
}

/** The year does not go out of date the way "4 years old" does. */
export function avalancheBadge(first: Date) {
  const year = first.getUTCFullYear();
  return { name: AVALANCHE + year, description: `First used Avalanche in ${year}`, icon: "🔺", rarity: year <= 2021 ? "Rare" : "Common" };
}

export const claimedOn = (now = new Date()) => `Claimed ${day(now, { day: "numeric", month: "long", year: "numeric" })}`;
export const firstUsedOn = (first: Date) => `First transaction ${day(first, { day: "numeric", month: "long", year: "numeric" })}`;
