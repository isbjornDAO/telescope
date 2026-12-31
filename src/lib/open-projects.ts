import data from "./open-projects.json";
import type { BuilderKind, BuilderTopic } from "./world/builder-board";

/** Open climate projects anyone can join. They run elsewhere and have not signed up here. */
export interface OpenProject {
  id: string;
  title: string;
  /** The GitHub account whose picture is its logo. */
  owner: string;
  topic: BuilderTopic;
  kind: BuilderKind;
  line: string;
  url: string;
  code?: string;
}
export const OPEN_PROJECTS = data.projects as OpenProject[];
export const OPEN_CHECKED = data.checked;
