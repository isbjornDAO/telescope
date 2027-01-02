import { IMPACTS, opensIn, dayOf, stageOf, TOURNAMENT, weekOf, type Stage, type Tournament } from "./impact";

/**
 * Everything the Tournaments page can run, in one shape: lanes to compete in, stages to get through, and how it is
 * decided. The impact tournament is the first. A hackathon fits the same page.
 */
export interface Lane {
  id: string;
  name: string;
  tone: string;
  /** What you are asked to do in it. */
  brief: string;
  /** What you hand in. */
  proof: string;
  /** Made up, to show the size of a good answer. The page says so. */
  example: string;
}
export interface ClimateEvent {
  id: string;
  name: string;
  title: string;
  line: string;
  /** Only shows what one would look like. Nothing in it is real, and nobody can enter. */
  example?: boolean;
  when: string;
  /** What stands along the top of the track, from the start to the finish. */
  stages: string[];
  lanes: Lane[];
  /** Who can come, what they hand in, who decides, and what happens to the winners. */
  facts: { who: string; entry: string; judging: string; winners: string };
}

const WHEN: Record<Stage, (t: Tournament) => string> = {
  soon: (t) => opensIn(t.opens),
  open: (t) => (t.starts ? `Starts ${dayOf(t.starts)}` : "Entries are open"),
  running: (t) => `Week ${weekOf(t)} of ${t.weeks}`,
  over: (t) => `Ended ${dayOf(t.ends!)}`,
};

const number = new Intl.NumberFormat("en-GB");

export const impactEvent = (t: Tournament = TOURNAMENT): ClimateEvent => ({
  id: "impact",
  name: "Impact race",
  title: `${t.weeks} weeks to move one number`,
  line: "Bring a result you can prove, then make it grow.",
  when: WHEN[stageOf(t)](t),
  stages: ["Proof", ...Array.from({ length: t.weeks }, (_, i) => `${i + 1}`)],
  lanes: IMPACTS.map((i) => ({ id: i.id, name: i.name, tone: i.tone, brief: i.counts, proof: i.proof, example: `${number.format(i.example.number)} ${i.example.unit}. ${i.example.line}.` })),
  facts: {
    who: "Any project with a result",
    entry: "One number, and the link that proves it",
    judging: "We check the proof, then everyone votes",
    winners: t.prizes.length ? t.prizes.map((p) => `${p.name}: ${p.amount}`).join(", ") : "Prizes are not set yet",
  },
});

/** What a hackathon would look like here. Example briefs only: no dates, teams, partners or prizes until there are some. */
export const HACKATHON_EXAMPLE: ClimateEvent = {
  id: "hackathon",
  name: "Hackathon",
  title: "Pick a brief, build it with a team",
  line: "An example of a climate hackathon. Nothing here is open yet.",
  example: true,
  when: "No dates yet",
  stages: ["Brief", "Teams", "Build", "Show", "Judging", "Winners"],
  lanes: [
    { id: "energy", name: "Energy", tone: "#ffd36b", brief: "Help a street use its own solar power first.", proof: "A working link and a two-minute film.", example: "A light in the window that turns green when power is clean." },
    { id: "oceans", name: "Oceans", tone: "#5cc8f5", brief: "Make one open ocean dataset useful to a beach town.", proof: "A working link and a two-minute film.", example: "A swim-safe sign fed by a public buoy." },
    { id: "wildlife", name: "Wildlife", tone: "#ff9d76", brief: "Save a field team an hour a day.", proof: "A working link and a two-minute film.", example: "A sorter that skips camera photos with no animal." },
    { id: "food", name: "Food", tone: "#c5df6b", brief: "Get good food eaten instead of thrown away.", proof: "A working link and a two-minute film.", example: "A shelf that texts the street when it is full." },
    { id: "waste", name: "Waste", tone: "#f7b267", brief: "Keep one kind of thing in use for longer.", proof: "A working link and a two-minute film.", example: "A parts finder for broken heaters." },
    { id: "open", name: "Anything else", tone: "#c9b6ff", brief: "Your own idea, if it helps the climate.", proof: "A working link and a two-minute film.", example: "Surprise us." },
  ],
  facts: {
    who: "Small teams, or come alone and find one",
    entry: "Something that works, and a short film",
    judging: "Experts check that it works, then everyone votes",
    winners: "Shown here, and on the project map",
  },
};
