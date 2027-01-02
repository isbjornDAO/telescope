"use client";

import { useEffect, useMemo, useRef, useState, type CSSProperties } from "react";
import { useRouter, useSearchParams } from "next/navigation";
import { ArrowLeft, Search, Stamp } from "lucide-react";
import { useAccount } from "wagmi";
import { Button } from "@/components/ui/button";
import { BuildPageShell } from "@/components/build/build-page-shell";
import { BoardWindow } from "@/components/projects/board-window";
import { PROJECTS_URL } from "@/components/projects/project-form";
import { ProjectWindow } from "@/components/projects/project-window";
import { RegisterWindow } from "@/components/projects/register-window";
import { fromOurs, KNOWN_PROJECTS, ProjectTile, type AnyProject } from "@/components/projects/tile";
import { TopicCards } from "@/components/projects/topic-cards";
import { TopicLine, TopicLink } from "@/components/projects/topic-line";
import { TOPIC_LOOK } from "@/components/projects/topics";
import { VoteButton } from "@/components/projects/vote-button";
import { isPlaced, WorldMap } from "@/components/projects/world-map";
import { WorldSide } from "@/components/projects/world-side";
import { useEntries } from "@/hooks/use-entries";
import { useProjectVotes } from "@/hooks/use-project-votes";
import { usePublicTeams } from "@/hooks/use-forum";
import { useWorldQuery } from "@/hooks/use-world";
import { COUNTRIES, isCountry } from "@/lib/countries";
import { byBacking } from "@/lib/project-votes";
import { isBuilderKind, isBuilderTopic, matchesProject, namedFirst, shelvesOf, TOPIC_LABELS, topicTiles, type BoardProject, type BuilderTopic } from "@/lib/world/builder-board";

const KINDS = [
  { id: null, label: "All" },
  { id: "software", label: "Software" },
  { id: "hardware", label: "Hardware" },
] as const;

/** This year's board. In January it still stands on last year's numbers, and says so. */
const YEAR = new Date().getFullYear();

/** What you look at is in the address, so Back and a shared link both work. */
function go(changes: Record<string, string | null>, how: "pushState" | "replaceState" = "pushState") {
  const next = new URLSearchParams(location.search);
  for (const [name, value] of Object.entries(changes)) {
    if (value === null) next.delete(name);
    else next.set(name, value);
  }
  const asked = next.toString();
  window.history[how](null, "", asked ? `/projects?${asked}` : "/projects");
}

export default function ProjectsPage() {
  const { address } = useAccount();
  const router = useRouter();
  const params = useSearchParams();
  const askedTopic = params.get("topic");
  const topic = isBuilderTopic(askedTopic) ? askedTopic : null;
  const askedKind = params.get("kind");
  const kind = isBuilderKind(askedKind) ? askedKind : null;
  const country = params.get("country") ?? "";
  const opened = params.get("project");
  const adding = params.get("add") !== null;
  const board = params.get("board") !== null;
  /** The address is a moment behind what you type, so the box keeps its own copy. */
  const [query, setQuery] = useState(params.get("q") ?? "");
  useEffect(() => {
    const back = () => setQuery(new URLSearchParams(location.search).get("q") ?? "");
    addEventListener("popstate", back);
    return () => removeEventListener("popstate", back);
  }, []);
  const [picked, setPicked] = useState<string | null>(null);
  const [lit, setLit] = useState<AnyProject | BuilderTopic | null>(null);
  const world = useRef<HTMLElement>(null);
  /** A window opened from here closes with Back. One opened by a link has nothing here to go back to. */
  const fromHere = useRef(false);

  const { data, isError, refetch } = useWorldQuery<{ projects: BoardProject[] }>(["builder-projects"], PROJECTS_URL);
  const { entries } = useEntries();
  const { votes, vote, error: voteError } = useProjectVotes();
  // An organisation leads to its page here, so it waits until that page is public.
  const publicTeams = usePublicTeams();
  // People's own projects come first in every topic.
  const all: AnyProject[] = useMemo(
    () => [
      ...(data?.projects ?? []).map((p) => fromOurs(p, entries.find((e) => e.project.id === p.id))),
      ...KNOWN_PROJECTS.filter((p) => !p.href || publicTeams.some((id) => p.href === `/organisations/${id}`)),
    ],
    [data, entries, publicTeams],
  );
  const placed = useMemo(() => all.filter(isPlaced), [all]);
  const everywhere = useMemo(
    // The most votes first. A name you typed still comes before that.
    () => namedFirst(byBacking(all.filter((p) => (!kind || p.kind === kind) && matchesProject(p, query)), votes), query),
    [all, kind, query, votes],
  );
  // The number beside a country is what you get when you pick it: everything there, whatever topic was open.
  const countries = useMemo(() => {
    const count = new Map<string, number>();
    for (const p of everywhere) if (p.home) count.set(p.home.country, (count.get(p.home.country) ?? 0) + 1);
    const some = Array.from(count).sort((a, b) => b[1] - a[1] || a[0].localeCompare(b[0]));
    return { some, none: Object.keys(COUNTRIES).filter((name) => !count.has(name)).sort((a, b) => a.localeCompare(b)) };
  }, [everywhere]);
  const found = useMemo(() => (country ? everywhere.filter((p) => p.home?.country === country) : everywhere), [everywhere, country]);
  const shown = useMemo(() => found.filter((p) => !topic || p.topic === topic), [found, topic]);
  const onMap = useMemo(() => shown.filter(isPlaced), [shown]);
  const tiles = topicTiles(found);
  const narrowed = Boolean(topic || country || query.trim());
  const open = all.find((p) => p.id === opened);
  // A picker can take the picked one off the map.
  const one = onMap.find((p) => p.id === picked) ?? null;

  const pick = (p: AnyProject | null) => {
    setPicked(p && p.id);
    setLit(null);
  };
  const pickTopic = (to: BuilderTopic | null) => {
    pick(null);
    go({ topic: to });
    // A card further down opens its topic from the top.
    if ((world.current?.getBoundingClientRect().top ?? 0) < 0) world.current?.scrollIntoView({ block: "start" });
  };
  const pickCountry = (to: string) => {
    pick(null);
    go({ country: to || null, topic: null }, "replaceState");
  };
  const show = (window: { project: string } | { add: string } | { board: string }) => {
    fromHere.current = true;
    go(window);
  };
  const close = () => {
    if (fromHere.current) history.back();
    else go({ project: null, add: null, board: null }, "replaceState");
    fromHere.current = false;
  };
  // What people here build stands at the top of a topic. The rest go by how full the shelf is.
  const shelves = topic ? shelvesOf(shown).sort((a, b) => Number(Boolean(b.cards[0].ours)) - Number(Boolean(a.cards[0].ours))) : [{ sub: "", cards: shown }];
  const openIt = (p: AnyProject) => (p.href ? router.push(p.href) : show({ project: p.id }));
  /** Yours comes up first in its topic, and the Earth turns to it. Without a country it opens instead. */
  const listed = async (saved: BoardProject) => {
    await refetch();
    setQuery("");
    setPicked(saved.id);
    go({ add: null, q: null, kind: null, country: null, topic: saved.topic, project: saved.country ? null : saved.id }, "replaceState");
    world.current?.scrollIntoView({ block: "start" });
  };
  const isMine = (p: AnyProject) => Boolean(address && p.ours?.owner.address.toLowerCase() === address.toLowerCase());
  const voteFor = (p: AnyProject, word?: boolean) => <VoteButton title={p.title} votes={votes[p.id]} own={isMine(p)} word={word} onVote={() => void vote(p.id)} />;
  const noteOf = (id: string) => (entries.some((e) => e.project.id === id) ? "In the tournament" : undefined);

  const TopicIcon = topic ? TOPIC_LOOK[topic].Icon : null;
  const finder = (
    <div className="world-find">
      <label className="find-box">
        <Search aria-hidden="true" />
        <input
          type="search"
          value={query}
          onChange={(e) => {
            setQuery(e.target.value);
            go({ q: e.target.value || null }, "replaceState");
          }}
          placeholder={topic ? `Search ${TOPIC_LABELS[topic]}` : `Search ${all.length} projects`}
          aria-label="Search projects"
        />
      </label>
      <select value={country} onChange={(e) => pickCountry(e.target.value)} aria-label="Country">
        <option value="">Every country</option>
        <optgroup label="With projects">
          {countries.some.map(([name, n]) => <option key={name} value={name}>{name}, {n === 1 ? "1 project" : `${n} projects`}</option>)}
        </optgroup>
        <optgroup label="None yet">
          {countries.none.map((name) => <option key={name} value={name}>{name}</option>)}
        </optgroup>
      </select>
      <div className="world-kinds" role="group" aria-label="Software or hardware">
        {KINDS.map(({ id, label }) => <button key={label} type="button" aria-pressed={kind === id} onClick={() => go({ kind: id }, "replaceState")}>{label}</button>)}
      </div>
    </div>
  );

  return (
    <BuildPageShell
      title="Projects"
      actions={
        <Button type="button" className="register" onClick={() => show({ add: "" })}>
          <Stamp aria-hidden="true" /> Register a project
        </Button>
      }
    >
      {opened && !open && (data || isError) && <p className="find-none" role="status">That project is not here any more.</p>}
      <section ref={world} className="world" aria-label={topic ? TOPIC_LABELS[topic] : "Map of projects"}>
        <p className="world-sum" aria-hidden="true"><b>{found.length}</b> {found.length === 1 ? "project" : "projects"}{country ? ` in ${country}` : ""}, by topic</p>
        <TopicLine tiles={tiles} topic={topic} onPick={pickTopic} onLit={setLit} />
        {topic && TopicIcon ? (
          // One topic: the map makes way, and its own projects follow straight under its name.
          <div className="topic-head" style={{ "--tone": TOPIC_LOOK[topic].tone } as CSSProperties}>
            <div>
              <TopicLink to={null} onPick={pickTopic} className="topic-back"><ArrowLeft aria-hidden="true" /> All topics</TopicLink>
              <h2><TopicIcon aria-hidden="true" /> <span>{TOPIC_LABELS[topic]}{country && ` in ${country}`} <small>{shown.length === 1 ? "1 project" : `${shown.length} projects`}</small></span></h2>
            </div>
            {finder}
          </div>
        ) : (
        <div className="world-body">
          <WorldMap all={placed} shown={onMap} narrowed={narrowed} land={isCountry(country) ? COUNTRIES[country] : undefined} picked={one} lit={lit} onPick={pick} />
          <div className="world-side">
            {finder}
            <WorldSide
              title={topic ? `${TOPIC_LABELS[topic]}${country && ` in ${country}`}` : country || (query.trim() ? "Found" : `Impact ${YEAR}`)}
              all={all}
              shown={shown}
              year={YEAR}
              narrowed={narrowed}
              picked={one}
              onPick={pick}
              onLit={setLit}
              onOpen={openIt}
              onBoard={() => show({ board: "" })}
              more={topic && country && found.length > shown.length ? { label: `All ${found.length} in ${country}`, onPick: () => pickTopic(null) } : undefined}
              vote={voteFor}
            />
          </div>
        </div>
        )}
      </section>
      {voteError && <p role="alert" className="said-error">{voteError}</p>}
      {isError && <p className="fine">Projects from people here did not load. <Button type="button" variant="link" onClick={() => void refetch()}>Try again</Button></p>}

      {narrowed ? (
        <>
          <h2 className="sr-only" aria-live="polite">{topic ? TOPIC_LABELS[topic] : "Found"}, {shown.length}</h2>
          {shelves.map(({ sub, cards }) => (
            <section key={sub} className="topic-shelf">
              {sub && <h3>{sub} <small>{cards.length}</small></h3>}
              <div className="tiles">
                {cards.map((p) => <ProjectTile key={p.id} project={p} onOpen={() => openIt(p)} note={noteOf(p.id)} vote={voteFor(p)} />)}
              </div>
            </section>
          ))}
          {!shown.length && <p className="find-none">{country ? `Nothing in ${country} yet.` : "Nothing here yet."} <Button type="button" variant="link" onClick={() => show({ add: "" })}>Register the first one</Button></p>}
        </>
      ) : (
        <TopicCards tiles={tiles} onPick={pickTopic} />
      )}

      {open && !open.href && (
        <ProjectWindow
          key={open.id}
          project={open}
          mine={isMine(open)}
          competing={entries.some((e) => e.project.id === open.id)}
          onClose={close}
          onChanged={() => void refetch()}
          vote={voteFor(open, true)}
        />
      )}
      {adding && <RegisterWindow country={isCountry(country) ? country : undefined} onDone={listed} onClose={close} />}
      {board && <BoardWindow projects={all} year={YEAR} onOpen={(p) => (p.href ? router.push(p.href) : go({ board: null, project: p.id }, "replaceState"))} onClose={close} />}
    </BuildPageShell>
  );
}
