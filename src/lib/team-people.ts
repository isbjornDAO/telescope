import type { Socials } from "./socials";
import data from "./team-people.json";

/** Who works on it, as each team lists its own people. */
export interface TeamPeople {
  /** `links` only when the team's own page gives them. */
  people?: { name: string; role: string; links?: Socials }[];
  /** Where they list everyone. */
  peopleUrl?: string;
  /** A team made of other teams. */
  members?: string[];
  ledBy?: { name: string; url: string };
}

export const peopleOf = (id: string): TeamPeople => (data as Record<string, TeamPeople>)[id] ?? {};

/** First and last letter of a name. Nobody's photo is used. */
export function faceOf(name: string): string {
  const words = name.split(" ").filter(Boolean);
  return Array.from(new Set([words[0], words[words.length - 1]])).map((w) => Array.from(w)[0].toUpperCase()).join("");
}
