"use client";

import { useState } from "react";
import Link from "next/link";
import { Bird, Check, Coffee, Cpu, HandHelping, Landmark, MessagesSquare, Palette, Plus, ShieldCheck, Sun, Trees, Waves, Wind, type LucideIcon } from "lucide-react";
import { useQuery, useQueryClient } from "@tanstack/react-query";
import { Button } from "@/components/ui/button";
import { useActor } from "@/hooks/use-forum";
import { toast } from "@/hooks/use-toast";
import { worldFetch } from "@/hooks/use-world";
import type { CommunityView, Helper } from "@/lib/forum/communities";
import { FORUM_BOARDS } from "@/lib/forum-boards";

const ICONS: Record<string, LucideIcon> = { gen: MessagesSquare, energy: Sun, oceans: Waves, forests: Trees, air: Wind, wildlife: Bird, tech: Cpu, gov: Landmark, avax_art: Palette, bridge: HandHelping, b: Coffee };
/** Two related colours for each, so a category is known by its mark. */
const HUES: Record<string, [string, string]> = {
  gen: ["#6fb8ff", "#3a68dc"],
  energy: ["#ffb52e", "#ee5f2c"],
  oceans: ["#35c9dc", "#1766cf"],
  forests: ["#8fce55", "#178a58"],
  air: ["#a9bde0", "#5f7fbd"],
  wildlife: ["#ff9a62", "#cf3f4b"],
  tech: ["#b594ff", "#6552e0"],
  gov: ["#8ba3bb", "#3f5877"],
  avax_art: ["#ff8fc0", "#b84fd0"],
  bridge: ["#6fd9b4", "#23938f"],
  b: ["#cfa57c", "#8a6040"],
};
/** What a category is called in a list or beside a post. The names in the database stay as they were, so every old post keeps its place. */
const SHORT: Record<string, string> = { gen: "General", gov: "Policy", avax_art: "Art", bridge: "New here", b: "Random" };
export const shortName = (board: string) => SHORT[board] ?? board.charAt(0).toUpperCase() + board.slice(1);

export function CommunityIcon({ name }: { name: string }) {
  const Icon = ICONS[name] ?? MessagesSquare;
  const [from, to] = HUES[name] ?? HUES.gen;
  return <i className="community-icon" style={{ background: `linear-gradient(145deg, ${from}, ${to})` }} aria-hidden="true"><Icon /></i>;
}

/** Where the answer is kept, for whoever changes what you follow. */
export const COMMUNITIES = ["forum", "communities"];
function useAnswer() {
  const { address } = useActor();
  return useQuery({ queryKey: [...COMMUNITIES, address ?? null], queryFn: () => worldFetch<{ communities: CommunityView[]; ops?: Helper[] }>("/api/forum/communities"), staleTime: 60_000, retry: false }).data;
}
export const useCommunities = () => useAnswer()?.communities ?? [];

/** Whether there is a category by this name: yes, no, or not known yet. */
export function useOffered(board?: string): boolean | undefined {
  const answer = useAnswer();
  if (!board || FORUM_BOARDS.some((b) => b.name === board)) return true;
  return answer && answer.communities.some((c) => c.name === board);
}

/** Everybody who looks after a category, once each. On an empty preview, made-up people in their place. */
export function useOps(): { people: Helper[]; example: boolean } {
  const data = useAnswer();
  const people = new Map<string, Helper>();
  for (const { name, mods } of data?.communities ?? [])
    for (const mod of mods) people.set(mod.address, { ...mod, boards: [...(people.get(mod.address)?.boards ?? []), name] });
  return people.size ? { people: Array.from(people.values()), example: false } : { people: data?.ops ?? [], example: true };
}

function useAct() {
  const { ready } = useActor();
  const qc = useQueryClient();
  const [busy, setBusy] = useState(false);
  const act = async (method: string, body: object) => {
    try {
      if (!(await ready())) return;
      setBusy(true);
      await worldFetch("/api/forum/communities", { method, body });
      await qc.invalidateQueries({ queryKey: COMMUNITIES });
    } catch (e) {
      toast({ title: e instanceof Error ? e.message : "That did not go through.", variant: "destructive" });
    } finally {
      setBusy(false);
    }
  };
  return { act, busy };
}

/** The top of one category: what it is for, and Follow. What you follow fills your Following feed. */
export function CommunityHead({ board }: { board: string }) {
  const about = FORUM_BOARDS.find((b) => b.name === board);
  const here = useCommunities().find((c) => c.name === board);
  const { act, busy } = useAct();
  if (!about) return <h1 className="talk-title">{board}</h1>;
  const on = Boolean(here?.joined);
  return (
    <header className="community-head">
      <CommunityIcon name={board} />
      <div>
        <h1 className="talk-title">{shortName(board)}</h1>
        <p>{about.description}</p>
      </div>
      <Button type="button" variant={on ? "plain" : "sun"} disabled={busy} onClick={() => void act("POST", { board, on: !on })}>
        {on ? <Check aria-hidden="true" /> : <Plus aria-hidden="true" />} {on ? "Following" : "Follow"}
      </Button>
    </header>
  );
}

const RULES = ["Be kind. Argue with the idea.", "Say where a number came from.", "No selling."];

/** The same three everywhere, said once. */
export const HouseRules = () => (
  <section className="about-community">
    <h2>House rules</h2>
    <ol>{RULES.map((r) => <li key={r}>{r}</li>)}</ol>
  </section>
);

/** For admins only: who looks after a category, and who asked to. */
export function WhoLooksAfter({ board }: { board: string }) {
  const here = useCommunities().find((c) => c.name === board);
  const { act, busy } = useAct();
  if (!here?.asking) return null;
  return (
    <section className="about-community">
      <h2>Mods</h2>
      {!here.mods.length && <p className="fine">No mods yet.</p>}
      <ul>
        {here.mods.map((m) => (
          <li key={m.address}>
            <ShieldCheck aria-hidden="true" /> <Link href={`/profile/${m.address}`}>{m.name}</Link>
            <Button type="button" variant="link" disabled={busy} onClick={() => void act("PATCH", { board, address: m.address, mod: false })}>Remove</Button>
          </li>
        ))}
      </ul>
      {here.asking.map((m) => (
        <p key={m.address} className="asking">
          <Link href={`/profile/${m.address}`}>{m.name}</Link>
          <Button type="button" size="sm" disabled={busy} onClick={() => void act("PATCH", { board, address: m.address, mod: true })}>Make a mod</Button>
        </p>
      ))}
    </section>
  );
}
