import data from "./open-projects.json";
import type { Measure } from "./impact-score";
import type { BuilderKind, BuilderTopic } from "./world/builder-board";

/** The town the team works from, or the one place it is about. Pages behind each are in docs/project-homes.md. */
export interface Home { town?: string; country: string; at: [lat: number, lon: number] }

/** One number it has reached, with the page that says so. `n` is the plain number behind `num`; weights are in kilograms and areas in square metres. `of` is what it counts, for its score. */
export interface Fact { num: string; n: number; of: Measure; unit: string; year?: number; src: string }

interface Listed {
  topic: BuilderTopic;
  /** The shelf it sits on inside its topic. */
  sub: string;
  kind: BuilderKind;
  line: string;
  home?: Home;
  fact?: Fact;
}

/** Real climate projects. They run elsewhere and have not signed up here. */
export interface OpenProject extends Listed {
  id: string;
  title: string;
  /** The GitHub account whose picture is its logo. */
  owner?: string;
  /** A logo file of our own in public/, once we have one. It wins over the GitHub picture. */
  logo?: string;
  url: string;
  code?: string;
  /** The page the line was checked against, when it is not the project's own site. */
  source?: string;
  /** Its own page on joining in. */
  help?: string;
  video?: string;
}

/** What the team behind a story is building. Its name, stage and page come from stories.json. */
export interface TeamProject extends Listed {
  id: string;
  title?: string;
  logo?: string;
}

export const OPEN_PROJECTS = data.projects as unknown as OpenProject[];
export const TEAM_PROJECTS = data.teams as unknown as TeamProject[];
export const OPEN_CHECKED = data.checked;
