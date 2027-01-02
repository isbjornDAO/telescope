"use client";

import { useState, type FormEvent, type ReactNode } from "react";
import { Button } from "@/components/ui/button";
import { ProjectForm, PROJECTS_URL } from "@/components/projects/project-form";
import { Dialog, DialogContent, DialogDescription, DialogTitle } from "@/components/ui/dialog";
import { WorldGate } from "@/components/world/world-gate";
import { useWorldMutation, useWorldQuery, worldFetch, useWorldSession } from "@/hooks/use-world";
import { amount, findImpact, IMPACTS, nowAt, PROOF_DAYS, TOURNAMENT, type EntryView } from "@/lib/impact";
import { HELP, type Help } from "@/lib/tournament-signups";
import type { BoardProject } from "@/lib/world/builder-board";

const said = (e: FormEvent<HTMLFormElement>) => {
  e.preventDefault();
  const form = new FormData(e.currentTarget);
  return (name: string) => String(form.get(name) ?? "").trim();
};

function Window({ title, note, onClose, children }: { title: string; note: string; onClose: () => void; children: ReactNode }) {
  return (
    <Dialog open onOpenChange={(on) => !on && onClose()}>
      <DialogContent className="happening project-window">
        <DialogTitle>{title}</DialogTitle>
        <DialogDescription className="happening-text">{note}</DialogDescription>
        {children}
      </DialogContent>
    </Dialog>
  );
}

const Problem = ({ error }: { error: unknown }) => (error ? <p role="alert" className="said-error form-wide">{(error as Error).message || "That did not save. Try again."}</p> : null);

const day = (from: number) => new Date(Date.now() + from * 86_400_000).toISOString().slice(0, 10);

/** Sign a project up: which one, what it has already changed, and the link that shows it. */
export function EnterWindow({ projectId, entered, onClose, onDone }: { projectId: string | null; entered: string[]; onClose: () => void; onDone: () => void }) {
  return (
    <Window title="Enter the tournament" note="For projects with a result to show. It can be small, if anyone can check it." onClose={onClose}>
      <WorldGate message="Sign in to enter with your project.">
        <Enter projectId={projectId} entered={entered} onDone={onDone} />
      </WorldGate>
    </Window>
  );
}

function Enter({ projectId, entered, onDone }: { projectId: string | null; entered: string[]; onDone: () => void }) {
  const { address } = useWorldSession();
  const { data, isPending, refetch } = useWorldQuery<{ projects: BoardProject[] }>(["builder-projects"], PROJECTS_URL);
  const [picked, setPicked] = useState(projectId);
  const [listing, setListing] = useState(false);
  const [impact, setImpact] = useState(IMPACTS[0].id);
  const enter = useWorldMutation(async (body: Record<string, unknown>) => {
    await worldFetch("/api/impact", { method: "POST", body });
    onDone();
  });
  if (isPending) return <i className="waiting" aria-label="Loading your projects" />;
  const mine = (data?.projects ?? []).filter((p) => p.owner.address.toLowerCase() === address?.toLowerCase() && !entered.includes(p.id));
  if (listing || !mine.length)
    return (
      <>
        <p>First, your project.</p>
        <ProjectForm onDone={(saved) => { setPicked(saved.id); setListing(false); void refetch(); }} />
      </>
    );
  const { unit, counts, proof } = findImpact(impact)!;
  return (
    <form
      className="form form-bare"
      onSubmit={(e) => {
        const text = said(e);
        enter.mutate({ projectId: text("project"), impact, goal: text("goal"), start: text("start"), proof: text("proof"), provenAt: text("provenAt") });
      }}
    >
      <label className="form-wide">
        Your project
        <select name="project" defaultValue={mine.find((p) => p.id === picked)?.id ?? mine[0].id}>
          {mine.map((p) => <option key={p.id} value={p.id}>{p.title}</option>)}
        </select>
      </label>
      <fieldset className="form-wide choices">
        <legend>What does it change?</legend>
        {IMPACTS.map((i) => (
          <label key={i.id}><input type="radio" name="impact" value={i.id} checked={impact === i.id} onChange={() => setImpact(i.id)} /><span>{i.name}</span></label>
        ))}
        <small aria-live="polite">{counts}</small>
      </fieldset>
      <label>Your result so far, in {unit}<input name="start" type="number" inputMode="decimal" min={0} step="any" required /></label>
      <label>When was that?<input name="provenAt" type="date" required min={day(-PROOF_DAYS)} max={day(0)} /></label>
      <label className="form-wide">Link that shows it<input name="proof" type="url" required placeholder="https://" /><small>{proof}</small></label>
      <label className="form-wide">What will be different in {TOURNAMENT.weeks} weeks?<textarea name="goal" required minLength={10} maxLength={280} rows={2} /></label>
      <Problem error={enter.error} />
      <Button type="submit" disabled={enter.isPending}>{enter.isPending ? "Sending…" : "Send it to be checked"}</Button>
      <Button type="button" variant="link" onClick={() => setListing(true)}>Use a new project</Button>
    </form>
  );
}

export function UpdateWindow({ entry, onClose, onDone }: { entry: EntryView; onClose: () => void; onDone: () => void }) {
  const save = useWorldMutation(async (body: Record<string, unknown>) => {
    await worldFetch(`/api/impact/${entry.id}`, { method: "POST", body });
    onDone();
  });
  return (
    <Window title="Where is your number now?" note={`It was ${amount(nowAt(entry))} ${findImpact(entry.impact)?.unit}. Anyone can open your proof.`} onClose={onClose}>
      <form
        className="form form-bare"
        onSubmit={(e) => {
          const text = said(e);
          save.mutate({ value: text("value"), proof: text("proof"), note: text("note") || undefined });
        }}
      >
        <label className="form-wide">Number now<input name="value" type="number" inputMode="decimal" min={0} step="any" required defaultValue={nowAt(entry)} /></label>
        <label className="form-wide">Link to the proof<input name="proof" type="url" required placeholder="https://" /><small>{findImpact(entry.impact)?.proof}</small></label>
        <label className="form-wide">What happened? (you can skip this)<input name="note" maxLength={280} /></label>
        <Problem error={save.error} />
        <Button type="submit" disabled={save.isPending}>{save.isPending ? "Saving…" : "Add it"}</Button>
      </form>
    </Window>
  );
}

const NOTE: Partial<Record<Help, string>> = { HOST: "Which city or university?", RESEARCH: "What do you need to find out, and why?" };

/** Sponsor, judge, host, or just hear when it starts. An email is enough. */
export function HelpWindow({ kind, onClose }: { kind: Help; onClose: () => void }) {
  const send = useWorldMutation(async (body: Record<string, unknown>) => worldFetch("/api/impact/signups", { method: "POST", body }), []);
  return (
    <Window title={HELP[kind]} note={send.isSuccess ? "Thank you. We will write to you." : "No account needed. Only the organisers see this."} onClose={onClose}>
      {!send.isSuccess && (
        <form
          className="form form-bare"
          onSubmit={(e) => {
            const text = said(e);
            send.mutate({ kind, name: text("name"), email: text("email"), note: text("note") || undefined, shareWithSponsors: text("share") === "on", website: text("website") });
          }}
        >
          <label className="form-wide">{kind !== "HEAR" && kind !== "JUDGE" ? "Your name, and who you are with" : "Your name"}<input name="name" required maxLength={80} autoComplete="name" /></label>
          <label className="form-wide">Email<input name="email" type="email" required maxLength={200} autoComplete="email" /></label>
          {kind !== "HEAR" && <label className="form-wide">{NOTE[kind] ?? "Anything we should know?"}<textarea name="note" rows={2} maxLength={1000} required={!!NOTE[kind]} /></label>}
          {kind === "HEAR" && <label className="form-wide form-check"><input type="checkbox" name="share" /> Sponsors may write to me too</label>}
          <input name="website" tabIndex={-1} autoComplete="off" aria-hidden="true" className="form-trap" />
          <Problem error={send.error} />
          <Button type="submit" disabled={send.isPending}>{send.isPending ? "Sending…" : "Send"}</Button>
        </form>
      )}
    </Window>
  );
}
