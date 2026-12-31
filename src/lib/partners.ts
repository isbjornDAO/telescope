import { STORIES } from "./stories";

/**
 * An organisation is public on the live site only once it has agreed and an admin switched it on at
 * /admin/organisations. Until then its page, logo, news, trips and follow button stay away. The story about it does not
 * wait: that is Telescope's own writing, and it names the organisation in plain words.
 *
 * A preview shows every organisation, so there is something to look at before anybody has been asked.
 */

/** Isbjorn makes Telescope, so its own page waits for nobody. */
export const ISBJORN = STORIES.find((s) => s.by === "Isbjorn")!;
export const OURS = [ISBJORN.id];
export const EVERY_TEAM = STORIES.map((s) => s.id);

export const ANSWERS = { new: "Not asked", asked: "Asked", yes: "Said yes", no: "Said no" } as const;
export type Answer = keyof typeof ANSWERS;

export interface Stand { public: boolean; status: Answer }

/** Switching one on says that they agreed. Without a yes it is off, whoever asks. */
export function standAfter(had: Stand, change: Partial<Stand>): Stand {
  if (change.public) return { public: true, status: "yes" };
  const status = change.status ?? had.status;
  return { status, public: status === "yes" && (change.public ?? had.public) };
}

/** True while this is about an organisation, its news or its trip, and that organisation is not among the public ones. A story never waits. */
export function waitsForYes(about: string | null | undefined, publicTeams: string[]): boolean {
  const team = /^(?:org|news|trip):([\w-]+)/.exec(about ?? "")?.[1];
  return team !== undefined && !publicTeams.includes(team);
}

/** One organisation as an admin sees it. Never sent to anybody else. */
export interface PartnerRow extends Stand {
  team: string;
  /** Isbjorn's own. There is nothing to switch. */
  ours: boolean;
  contact: string;
  note: string;
  changedBy: string | null;
  changedAt: string | null;
}
