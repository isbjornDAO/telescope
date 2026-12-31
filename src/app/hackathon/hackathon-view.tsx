"use client";

import { useState } from "react";
import Link from "next/link";
import { Check, Flag, Handshake, Send, Trophy } from "lucide-react";
import { BuildPageShell } from "@/components/build/build-page-shell";
import { RetroBox, fmtDate } from "@/components/world/primitives";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";
import { worldFetch } from "@/hooks/use-world";
import { HACKATHON, kindsFor, type HackathonStage, type SignupKind } from "@/lib/hackathon";

const KIND_LABEL: Record<SignupKind, string> = {
  PROJECT: "Submit a project",
  BUILDER: "Join",
  SPONSOR: "Sponsor",
  HELPER: "Judge or mentor",
};

const NOTE_LABEL: Record<SignupKind, string> = {
  PROJECT: "What does it do, and who made it?",
  BUILDER: "What would you like to build? (optional)",
  SPONSOR: "Your company, and what you'd like to support",
  HELPER: "What do you know about? (optional)",
};

const STAGE_LABEL: Record<HackathonStage, string> = {
  interest: "Sign-ups open",
  upcoming: "Starting soon",
  building: "Building now",
  closed: "Submissions closed",
};

export function HackathonView({ stage }: { stage: HackathonStage }) {
  const h = HACKATHON;
  const kinds = kindsFor(stage);
  const [kind, setKind] = useState<SignupKind>(kinds[0]);
  const [share, setShare] = useState(false);
  const [state, setState] = useState<"idle" | "sending" | "sent">("idle");
  const [error, setError] = useState<string | null>(null);

  function choose(k: SignupKind) {
    setKind(k);
    setState("idle");
    setError(null);
  }

  async function submit(e: React.FormEvent<HTMLFormElement>) {
    e.preventDefault();
    const f = new FormData(e.currentTarget);
    setState("sending");
    setError(null);
    try {
      await worldFetch("/api/hackathon", {
        method: "POST",
        body: {
          kind,
          name: f.get("name"),
          email: f.get("email"),
          note: f.get("note") || undefined,
          link: f.get("link") || undefined,
          website: f.get("website") || undefined,
          shareWithSponsors: (kind === "BUILDER" || kind === "PROJECT") && share,
        },
      });
      setState("sent");
    } catch (err) {
      setError((err as Error).message);
      setState("idle");
    }
  }

  return (
    <BuildPageShell
      eyebrow={STAGE_LABEL[stage]}
      title={h.name}
      description={h.tagline}
      actions={
        <a href="#take-part" className="retro-btn-blue text-sm px-4 py-2 font-bold">
          {KIND_LABEL[kinds[0]]}
        </a>
      }
    >
      <div className="grid gap-4 md:grid-cols-2">
        <RetroBox title="How it works" icon={<Flag />}>
          <ol className="list-decimal pl-5 space-y-1.5 text-sm text-zinc-700 dark:text-zinc-300">
            <li>Join alone or with friends.</li>
            <li>Build a tool for a real climate problem. Code, design and research all count.</li>
            <li>Submit a link. Judges pick the winners.</li>
          </ol>
          {h.challenge && <p className="mt-3 text-sm font-bold">{h.challenge}</p>}
          <p className="mt-3 text-xs text-muted-foreground">
            {h.startsAt && h.endsAt
              ? `${fmtDate(h.startsAt)} to ${fmtDate(h.endsAt)}`
              : "The first date and place come next. Sign up and we'll email you."}
          </p>
          <Link href="/forum" className="mt-3 inline-block text-xs font-bold text-[#2689BF] dark:text-[#52aae0] hover:underline">
            Find teammates in the forum
          </Link>
        </RetroBox>

        <RetroBox title="Prizes and sponsors" icon={<Trophy />}>
          {h.prizes.length > 0 ? (
            <ul className="space-y-1.5 text-sm">
              {h.prizes.map((p) => (
                <li key={p.name} className="flex justify-between gap-3">
                  <span>
                    {p.name}
                    {p.sponsor && <span className="text-muted-foreground"> · {p.sponsor}</span>}
                  </span>
                  <span className="font-bold tabular-nums">{p.amount}</span>
                </li>
              ))}
            </ul>
          ) : (
            <p className="text-sm text-zinc-700 dark:text-zinc-300">
              Prizes are announced once they are funded.
            </p>
          )}
          {h.sponsors.length > 0 && (
            <div className="mt-3 flex flex-wrap gap-1.5">
              {h.sponsors.map((s) => (
                <a key={s.name} href={s.url} target="_blank" rel="noopener noreferrer" className="retro-profile-tag">
                  {s.name}
                </a>
              ))}
            </div>
          )}
          <p className="mt-3 text-xs text-muted-foreground">
            Sponsors fund the prizes and the running of the event. They never pick the winners alone.
          </p>
          {kind !== "SPONSOR" && (
            <a
              href="#take-part"
              onClick={() => choose("SPONSOR")}
              className="mt-3 inline-flex items-center gap-1.5 text-xs font-bold text-[#2689BF] dark:text-[#52aae0] hover:underline"
            >
              <Handshake className="h-3.5 w-3.5" /> Sponsor a prize
            </a>
          )}
        </RetroBox>
      </div>

      <div id="take-part" className="scroll-mt-4">
        <RetroBox title="Take part" icon={<Send />}>
          <div className="flex flex-wrap gap-2 mb-4" role="group" aria-label="How you want to take part">
            {kinds.map((k) => (
              <button
                key={k}
                type="button"
                aria-pressed={k === kind}
                onClick={() => choose(k)}
                className={
                  k === kind
                    ? "retro-btn-blue text-xs px-3 py-1.5 font-bold"
                    : "text-xs px-3 py-1.5 font-bold rounded border border-zinc-300 dark:border-zinc-700 hover:border-[#2689BF]"
                }
              >
                {KIND_LABEL[k]}
              </button>
            ))}
          </div>

          {state === "sent" ? (
            <p role="status" className="flex items-center gap-2 text-sm font-bold">
              <Check className="h-4 w-4 text-emerald-600" /> Got it. We&apos;ll email you.
            </p>
          ) : (
            <form key={kind} onSubmit={submit} className="space-y-3 max-w-xl">
              <div className="grid gap-3 sm:grid-cols-2">
                <div>
                  <Label htmlFor="h-name">Name</Label>
                  <Input id="h-name" name="name" required maxLength={80} autoComplete="name" />
                </div>
                <div>
                  <Label htmlFor="h-email">Email</Label>
                  <Input id="h-email" name="email" type="email" required maxLength={200} autoComplete="email" />
                </div>
              </div>
              {kind === "PROJECT" && (
                <div>
                  <Label htmlFor="h-link">Link to your project</Label>
                  <Input id="h-link" name="link" type="url" required maxLength={300} placeholder="https://" />
                </div>
              )}
              <div>
                <Label htmlFor="h-note">{NOTE_LABEL[kind]}</Label>
                <Textarea
                  id="h-note"
                  name="note"
                  rows={3}
                  maxLength={1000}
                  required={kind === "PROJECT" || kind === "SPONSOR"}
                />
              </div>
              <input name="website" tabIndex={-1} autoComplete="off" aria-hidden="true" className="hidden" />
              {(kind === "BUILDER" || kind === "PROJECT") && (
                <label className="flex items-start gap-2 text-xs">
                  <input type="checkbox" checked={share} onChange={(e) => setShare(e.target.checked)} className="mt-0.5" />
                  Sponsors may contact me about work or funding
                </label>
              )}
              {error && <p role="alert" className="text-sm text-red-600">{error}</p>}
              <button type="submit" disabled={state === "sending"} className="retro-btn-blue text-sm px-4 py-2 font-bold">
                {state === "sending" ? "Sending…" : KIND_LABEL[kind]}
              </button>
              <p className="text-[11px] text-muted-foreground">Only the organizers see your email, unless you agree to sponsor contact.</p>
            </form>
          )}
        </RetroBox>
      </div>
    </BuildPageShell>
  );
}
