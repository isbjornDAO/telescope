/**
 * Real climate people, each with one piece they published, for the examples on a preview. Nobody here was asked, and
 * nobody here is on Telescope: no account, no tick, no words of theirs. A made-up bear shares the piece under its own
 * title, with a link to where it came out, and that is all. Like every example, never on the live site.
 *
 * Roles and pieces are as these pages gave them on 31 December 2026. Read them again before using one anywhere else,
 * and ask the person before showing them as anything more than a link.
 */
export interface ExamplePerson {
  id: string;
  name: string;
  /** As the page beside it gives it. */
  role: string;
  /** Their own page, or their employer's. */
  page: string;
  piece: {
    /** Its own title. */
    title: string;
    url: string;
    /** What it is, up to the word their name follows: "A TED talk by". */
    what: string;
    /** Who made it with them, when a count says it better than names. */
    others?: string;
  };
}

const PEOPLE = {
  "alysa-mccall": {
    name: "Alysa McCall",
    role: "Director of Science, Polar Bears International",
    page: "https://polarbearsinternational.org/what-we-do/our-team/alysa-mccall/",
    piece: { title: "What to Do When There's a Polar Bear in Your Backyard", url: "https://www.youtube.com/watch?v=wLszqfNPNBo", what: "A TED talk by" },
  },
  "katharine-hayhoe": {
    name: "Katharine Hayhoe",
    role: "Chief Scientist, The Nature Conservancy",
    page: "https://www.nature.org/en-us/about-us/who-we-are/our-people/katharine-hayhoe",
    piece: { title: "A climate win in my backyard", url: "https://www.talkingclimate.ca/p/a-climate-win-in-my-backyard", what: "A Talking Climate newsletter by" },
  },
  "joyce-kimutai": {
    name: "Joyce Kimutai",
    role: "climate scientist, Imperial College London",
    page: "https://profiles.imperial.ac.uk/j.kimutai",
    piece: { title: "Climate change has doubled the world's heatwaves: how Africa is affected", url: "https://theconversation.com/climate-change-has-doubled-the-worlds-heatwaves-how-africa-is-affected-258594", what: "An article in The Conversation by" },
  },
  "daniel-swain": {
    name: "Daniel Swain",
    role: "climate scientist, University of California Agriculture and Natural Resources",
    page: "https://weatherwest.com/about",
    piece: { title: "Very strong late Dec storm to bring notable California flood/wind risk; active pattern to continue", url: "https://www.youtube.com/watch?v=A7hMUhd-4e8", what: "A recorded live session by" },
  },
  "david-obura": {
    name: "David Obura",
    role: "Founding Director, CORDIO East Africa",
    page: "https://cordioea.net/team/",
    piece: { title: "Biodiversity, ecosystem services and sustainability: is it time for a reset?", url: "https://www.youtube.com/watch?v=WcyM7qM7xuI", what: "A talk with" },
  },
  "farwiza-farhan": {
    name: "Farwiza Farhan",
    role: "Co-founder, HAkA",
    page: "https://whitleyaward.org/2026/04/30/indonesias-farwiza-farhan-and-haka-win-2026-whitley-gold-award-to-accelerate-community-protection-of-globally-significant-leuser-ecosystem/",
    piece: { title: "Farwiza Farhan & the communities protecting Indonesia's Leuser Ecosystem", url: "https://www.youtube.com/watch?v=U0J-CcRezo0", what: "A video with" },
  },
  "hannah-ritchie": {
    name: "Hannah Ritchie",
    role: "Deputy Editor, Our World in Data",
    page: "https://ourworldindata.org/team/hannah-ritchie",
    piece: { title: "A 73% average decline in wildlife populations: an overview of the 2026 Living Planet Index report", url: "https://ourworldindata.org/2026-lpi-update", what: "An article by" },
  },
  "roxy-mathew-koll": {
    name: "Roxy Mathew Koll",
    role: "climate scientist, Indian Institute of Tropical Meteorology",
    page: "https://www.climate.rocksea.org/people/roxy-mathew-koll/",
    piece: { title: "The ocean at our doorstep", url: "https://www.youtube.com/watch?v=9c0GWSfb3i8", what: "A talk by" },
  },
  "gladys-kalema-zikusoka": {
    name: "Gladys Kalema-Zikusoka",
    role: "Founder and CEO, Conservation Through Public Health",
    page: "https://ctph.org/meet-the-team/",
    piece: { title: "Walking With Gorillas: Integrating Health and People in Conservation", url: "https://www.youtube.com/watch?v=wxkaPd74Tak", what: "A talk by" },
  },
  "ed-hawkins": {
    name: "Ed Hawkins",
    role: "Professor of Climate Science, University of Reading",
    page: "https://research.reading.ac.uk/meteorology/people/ed-hawkins/",
    piece: { title: "#ShowYourStripes 2026", url: "https://climatelabbook.substack.com/p/showyourstripes-2026", what: "A Climate Lab Book post by" },
  },
  "bernardo-flores": {
    name: "Bernardo Flores",
    role: "researcher, Federal University of Santa Catarina",
    page: "https://ipes.ufsc.br/en/team/bernardo-flores-2/",
    piece: { title: "Critical transitions in the Amazon forest system", url: "https://pmc.ncbi.nlm.nih.gov/articles/PMC10866695", what: "A paper in Nature by", others: "23 others" },
  },
  "sarah-perkins-kirkpatrick": {
    name: "Sarah Perkins-Kirkpatrick",
    role: "Professor of Climate Science, Australian National University",
    page: "https://fennerschool.anu.edu.au/people/sarah-perkins-kirkpatrick",
    piece: { title: "Too hot, too humid: why the sustained heatwave in India and Pakistan is so dangerous", url: "https://theconversation.com/too-hot-too-humid-why-the-sustained-heatwave-in-india-and-pakistan-is-so-dangerous-283762", what: "An article in The Conversation by Oluwafemi E. Adeyeri and" },
  },
  "hindou-oumarou-ibrahim": {
    name: "Hindou Oumarou Ibrahim",
    role: "President, Association for Indigenous Women and Peoples of Chad",
    page: "https://events.unglobalcompact.org/LeadersSummit2026/speaker/2419676/hindou-oumarou-ibrahim",
    piece: { title: "Indigenous knowledge meets science to take on climate change", url: "https://www.ted.com/talks/hindou_oumarou_ibrahim_indigenous_knowledge_meets_science_to_take_on_climate_change", what: "A TED talk by" },
  },
  "moleni-tuuholoaki": {
    name: "Moleni Tu'uholoaki",
    role: "oceanographer, Pacific Community",
    page: "https://islandsbusiness.com/?p=51476",
    piece: { title: "Tropical cyclone climatology, variability, and trends in the Tonga region, Southwest Pacific", url: "https://doaj.org/article/961e92ee130a4f1495afe30a494a27d9", what: "A paper in Weather and Climate Extremes by", others: "four others" },
  },
  "purnima-devi-barman": {
    name: "Purnima Devi Barman",
    role: "Founder of the Hargila Army",
    page: "https://www.unep.org/championsofearth/laureates/2022/dr-purnima-devi-barman",
    piece: { title: "Conserving the endangered Greater Adjutant Stork through people's movement in Assam", url: "https://www.youtube.com/watch?v=fTNnXsp4mmM", what: "A seminar at the University of Minnesota by" },
  },
} satisfies Record<string, Omit<ExamplePerson, "id">>;

export type ExamplePersonId = keyof typeof PEOPLE;

export const EXAMPLE_PEOPLE: ExamplePerson[] = Object.entries(PEOPLE).map(([id, person]) => ({ id, ...person }));

/** What a share ends with: the piece, who made it, and the link. The link stands last, as people paste one, so a video plays in place. */
export function shared(id: ExamplePersonId): string {
  const { name, role, piece }: Omit<ExamplePerson, "id"> = PEOPLE[id];
  return `${piece.title}\n${piece.what} ${name}, ${role}${piece.others ? `, with ${piece.others}` : ""}\n${piece.url}`;
}
