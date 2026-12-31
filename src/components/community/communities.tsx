"use client";

import { useState } from "react";
import Link from "next/link";
import { Bird, Check, Coffee, Cpu, HandHelping, Landmark, MessagesSquare, Palette, Plus, ShieldCheck, Sun, Trees, Waves, Wind, type LucideIcon } from "lucide-react";
import { useQuery, useQueryClient } from "@tanstack/react-query";
import { Button } from "@/components/ui/button";
import { useActor } from "@/hooks/use-forum";
import { toast } from "@/hooks/use-toast";
import { worldFetch } from "@/hooks/use-world";
import type { CommunityView } from "@/lib/forum/communities";
import { FORUM_BOARDS } from "@/lib/forum-boards";

const ICONS: Record<string, LucideIcon> = { gen: MessagesSquare, energy: Sun, oceans: Waves, forests: Trees, air: Wind, wildlife: Bird, tech: Cpu, gov: Landmark, avax_art: Palette, bridge: HandHelping, b: Coffee };
const TONES: Record<string, string> = { energy: "#ffd36b", oceans: "#5cc8f5", forests: "#6fd68a", air: "#b9c4ee", wildlife: "#ff9d76", tech: "#a5d8e6" };

export function CommunityIcon({ name }: { name: string }) {
  const Icon = ICONS[name] ?? MessagesSquare;
  return <i className="community-icon" style={{ background: TONES[name] ?? "#d5e2f0" }} aria-hidden="true"><Icon /></i>;
}

const KEY = ["forum", "communities"];
export function useCommunities() {
  const { address } = useActor();
  const { data } = useQuery({ queryKey: [...KEY, address ?? null], queryFn: () => worldFetch<{ communities: CommunityView[] }>("/api/forum/communities"), staleTime: 60_000, retry: false });
  return data?.communities ?? [];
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
        <h1 className="talk-title">{about.title}</h1>
        <p>{about.description}</p>
      </div>
      <Button type="button" variant={on ? "plain" : "sun"} disabled={busy} onClick={() => void act("POST", { board, on: !on })}>
        {on ? <Check aria-hidden="true" /> : <Plus aria-hidden="true" />} {on ? "Joined" : "Join"}
      </Button>
    </header>
  );
}

const RULES = ["Be kind. Argue with the idea.", "Say where a number came from.", "No selling."];

/** Beside one community: how many joined, who runs it, and its rules. */
export function CommunityAbout({ board }: { board: string }) {
  const here = useCommunities().find((c) => c.name === board);
  const { act, busy } = useAct();
  return (
    <section className="about-community">
      {!!here?.members && <p><b>{here.members.toLocaleString("en-GB")}</b> {here.members === 1 ? "member" : "members"}</p>}
      <h2>Mods</h2>
      {here?.mods.length ? (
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
      {!here?.mod && (
        <Button type="button" variant="plain" size="sm" disabled={busy || here?.asked} onClick={() => void act("POST", { board, on: true, ask: true })}>
          {here?.asked ? "You asked to help" : "Help run it"}
        </Button>
      )}
      <h2>Rules</h2>
      <ol>{RULES.map((r) => <li key={r}>{r}</li>)}</ol>
    </section>
  );
}
