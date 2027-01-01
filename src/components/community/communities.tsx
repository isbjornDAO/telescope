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
/** Two related colours for each, so a community is known by its mark. */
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
/** Board names from the database that do not read well after "t/". */
const SHORT: Record<string, string> = { gen: "general", gov: "policy", avax_art: "art", bridge: "newcomers", b: "random" };
export const shortName = (board: string) => `t/${SHORT[board] ?? board}`;

export function CommunityIcon({ name }: { name: string }) {
  const Icon = ICONS[name] ?? MessagesSquare;
  const [from, to] = HUES[name] ?? HUES.gen;
  return <i className="community-icon" style={{ background: `linear-gradient(145deg, ${from}, ${to})` }} aria-hidden="true"><Icon /></i>;
}

const KEY = ["forum", "communities"];
function useAnswer() {
  const { address } = useActor();
  return useQuery({ queryKey: [...KEY, address ?? null], queryFn: () => worldFetch<{ communities: CommunityView[]; ops?: Helper[] }>("/api/forum/communities"), staleTime: 60_000, retry: false }).data;
}
export const useCommunities = () => useAnswer()?.communities ?? [];

/** Whether there is a community by this name: yes, no, or not known yet. */
export function useOffered(board?: string): boolean | undefined {
  const answer = useAnswer();
  if (!board || FORUM_BOARDS.some((b) => b.name === board)) return true;
  return answer && answer.communities.some((c) => c.name === board);
}

/** Everybody who helps run a community, once each. On an empty preview, made-up people in their place. */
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
      await qc.invalidateQueries({ queryKey: KEY });
    } catch (e) {
      toast({ title: e instanceof Error ? e.message : "That did not go through.", variant: "destructive" });
    } finally {
      setBusy(false);
    }
  };
  return { act, busy };
}

/** The top of one community: what it is for, and Join. */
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
        {on ? <Check aria-hidden="true" /> : <Plus aria-hidden="true" />} {on ? "Joined" : "Join"}
      </Button>
    </header>
  );
}

const RULES = ["Be kind. Argue with the idea.", "Say where a number came from.", "No selling."];

/** Beside one community: how many joined, who runs it, and its rules. A closed one has only its rules: nobody runs it or can ask to. */
export function CommunityAbout({ board }: { board: string }) {
  const here = useCommunities().find((c) => c.name === board);
  const { act, busy } = useAct();
  return (
    <section className="about-community">
      {!!here?.members && <p><b>{here.members.toLocaleString("en-GB")}</b> {here.members === 1 ? "member" : "members"}</p>}
      {here && <h2>Mods</h2>}
      {!here ? null : here.mods.length ? (
        <ul>
          {here.mods.map((m) => (
            <li key={m.address}>
              <ShieldCheck aria-hidden="true" /> <Link href={`/profile/${m.address}`}>{m.name}</Link>
              {here.asking && <Button type="button" variant="link" disabled={busy} onClick={() => void act("PATCH", { board, address: m.address, mod: false })}>Remove</Button>}
            </li>
          ))}
        </ul>
      ) : (
        <p className="fine">No mods yet.</p>
      )}
      {here?.asking?.map((m) => (
        <p key={m.address} className="asking">
          <Link href={`/profile/${m.address}`}>{m.name}</Link>
          <Button type="button" size="sm" disabled={busy} onClick={() => void act("PATCH", { board, address: m.address, mod: true })}>Make a mod</Button>
        </p>
      ))}
      {here && !here.mod && (
        <Button type="button" variant="plain" size="sm" disabled={busy || here.asked} onClick={() => void act("POST", { board, on: true, ask: true })}>
          {here.asked ? "You asked to help" : "Help run it"}
        </Button>
      )}
      <h2>Rules</h2>
      <ol>{RULES.map((r) => <li key={r}>{r}</li>)}</ol>
    </section>
  );
}
