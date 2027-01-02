import type { ReactNode } from "react";
import type { BuilderTopic } from "@/lib/world/builder-board";

const around = (n: number) => Array.from({ length: n }, (_, i) => (i * 360) / n);

/** What a project's face sits in, for each topic: a solar panel, a flower, a balloon. What it stands on is drawn in look.css. */
export const SCENE_ART: Partial<Record<BuilderTopic, ReactNode>> = {
  energy: <svg viewBox="0 0 64 44"><path d="M12 2h40l10 40H2z" /><path d="M22 2l-5 40M32 2v40M42 2l5 40M9 14h46M6 27h52" /></svg>,
  oceans: <svg viewBox="0 0 40 70"><circle cx="9" cy="58" r="4" /><circle cx="31" cy="44" r="3" /><circle cx="14" cy="26" r="2.5" /></svg>,
  air: (
    <svg viewBox="0 0 48 66">
      <path className="art-deep" d="M24 1C10 1 1 11 1 24c0 12 9 20 15 28h16c6-8 15-16 15-28C47 11 38 1 24 1Z" />
      <path className="art-pale" d="M24 1c-6 0-10 11-10 23s3 21 6 28h8c3-7 6-16 6-28S30 1 24 1Z" />
      <path className="art-dark" d="M18 53l1 5h10l1-5M18 58h12v7H18z" />
    </svg>
  ),
  wildlife: (
    <svg viewBox="0 0 48 66">
      <g className="art-bird"><circle cx="31" cy="17" r="7.5" /><path className="art-beak" d="M37 15l7 2.5-7 2.5z" /><circle className="art-dark" cx="33.5" cy="15.5" r="1.4" /></g>
      <path className="art-pale" d="M6 39 24 25l18 14v26H6z" />
      <path className="art-deep" d="M24 20 48 39l-4 5L24 28 4 44l-4-5z" />
    </svg>
  ),
  food: <svg viewBox="-50 -50 100 100">{around(12).map((turn) => <ellipse key={turn} cy="-37" rx="8.5" ry="13" transform={`rotate(${turn})`} />)}</svg>,
};
