import data from "./team-people.json";

/** Who works on it, as each team lists its own people. Only the organisation's page loads this. */
export interface TeamPeople {
  people?: { name: string; role: string }[];
  /** Where they list everyone. */
  peopleUrl?: string;
  /** A team made of other teams. */
  members?: string[];
  ledBy?: { name: string; url: string };
}

export const peopleOf = (id: string): TeamPeople => (data as Record<string, TeamPeople>)[id] ?? {};
