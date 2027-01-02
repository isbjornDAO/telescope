"use client";

import { useRef, useState, type CSSProperties } from "react";
import { Dialog, DialogContent, DialogDescription, DialogTitle } from "@/components/ui/dialog";
import { Mark } from "@/components/mark";
import { ProjectForm, type Draft } from "@/components/projects/project-form";
import { lookOf } from "@/components/projects/topics";
import { WorldGate } from "@/components/world/world-gate";
import { isBuilderTopic, TOPIC_LABELS, type BoardProject } from "@/lib/world/builder-board";

const SCALLOPS = 18;
/** The wavy edge of a wax seal. */
const EDGE = Array.from({ length: SCALLOPS }, (_, i) => {
  const at = (turn: number, r: number) => [Math.cos(turn) * r, Math.sin(turn) * r].map((n) => n.toFixed(2)).join(" ");
  const step = (Math.PI * 2) / SCALLOPS;
  return `${i ? "" : `M${at(0, 45)}`}Q${at((i + 0.5) * step, 53)} ${at((i + 1) * step, 45)}`;
}).join("") + "Z";

/** Telescope's own seal: a dashed outline until something is registered, then it comes down. */
export function Seal({ stamped }: { stamped?: boolean }) {
  return (
    <svg className="seal" viewBox="-56 -56 112 112" data-stamped={stamped || undefined} aria-hidden="true">
      <path d={EDGE} />
      <circle r="37" />
      <defs><path id="seal-round" d="M0 29.5A29.5 29.5 0 1 1 .01 29.5" /></defs>
      <text><textPath href="#seal-round" startOffset="50%" textAnchor="middle">TELESCOPE REGISTER</textPath></text>
      <image href="/logos/telescope-mark-dark.svg" x="-17" y="-16" width="34" height="32" />
    </svg>
  );
}

/** How long the seal stays in sight before the map takes over. */
const STAMP_MS = 1300;

interface Props {
  country?: string;
  onDone: (saved: BoardProject) => void | Promise<void>;
  onClose: () => void;
}

/** Registering a project: the certificate fills in while you type, and gets its seal once it is saved. */
export function RegisterWindow({ country, onDone, onClose }: Props) {
  const [draft, setDraft] = useState<Draft>({});
  const [stamped, setStamped] = useState(false);
  const closing = useRef(false);
  const topic = isBuilderTopic(draft.topic) ? draft.topic : "energy";
  const title = draft.title || "Your project";
  const tone = lookOf(topic).tone;
  const done = async (saved: BoardProject) => {
    setStamped(true);
    const wait = matchMedia("(prefers-reduced-motion: reduce)").matches ? 0 : STAMP_MS;
    await new Promise((go) => setTimeout(go, wait));
    if (!closing.current) await onDone(saved);
  };
  return (
    <Dialog
      open
      onOpenChange={(on) => {
        if (on) return;
        closing.current = true;
        onClose();
      }}
    >
      <DialogContent className="happening project-window">
        <DialogTitle>Register a project</DialogTitle>
        <DialogDescription className="sr-only">It shows on the map and on your profile.</DialogDescription>
        <div className="certificate" style={{ "--tone": tone } as CSSProperties}>
          <Mark title={title} tone={tone} emoji={draft.emoji} />
          <p>
            <small>Climate project</small>
            <b>{title}</b>
            <span>{TOPIC_LABELS[topic]}{draft.country || country ? `, ${draft.country || country}` : ""}</span>
          </p>
          <Seal stamped={stamped} />
          <span className="sr-only" role="status">{stamped ? `${title} is registered` : ""}</span>
        </div>
        <WorldGate message="Sign in to register your project.">
          <ProjectForm country={country} onDraft={setDraft} onDone={done} />
        </WorldGate>
      </DialogContent>
    </Dialog>
  );
}
