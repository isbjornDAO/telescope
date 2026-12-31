import data from "./open-projects.json";
import type { BuilderKind, BuilderPart, BuilderTopic } from "./world/builder-board";

/** Real climate projects. They run elsewhere and have not signed up here. */
export interface OpenProject {
  id: string;
  title: string;
  /** The GitHub account whose picture is its logo. */
  owner?: string;
  /** A logo file of our own in public/, once we have one. It wins over the GitHub picture. */
  logo?: string;
  topic: BuilderTopic;
  kind: BuilderKind;
  part: BuilderPart;
  line: string;
  url: string;
  code?: string;
  /** The page the line was checked against, when it is not the project's own site. */
  source?: string;
}

/** What the team behind a story is building. Its name, stage and page come from stories.json. */
export interface TeamProject {
  id: string;
  title?: string;
  logo?: string;
  topic: BuilderTopic;
  kind: BuilderKind;
  part: BuilderPart;
  line: string;
}

export const OPEN_PROJECTS = data.projects as OpenProject[];
export const TEAM_PROJECTS = data.teams as TeamProject[];
export const OPEN_CHECKED = data.checked;
