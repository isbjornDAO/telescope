"use client";

import { useEffect, useRef, useState, type FormEvent } from "react";
import { Button } from "@/components/ui/button";
import { useSaveMe } from "@/hooks/use-world";
import { cleanName, HANDLE_RE } from "@/lib/names";

interface Props {
  /** What is in the box. The button above shows it as they type. */
  name: string;
  onType: (name: string) => void;
  onClose: () => void;
  /** They opened it themselves, so the box is ready to type in. */
  asked: boolean;
}

/** Hangs under the top corner, where the name will stand. It covers nothing they need: posting works without it. */
export function NameCard({ name, onType, onClose, asked }: Props) {
  const save = useSaveMe();
  const box = useRef<HTMLInputElement>(null);
  const [away] = useState(() => window.scrollY > 72);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    if (asked) box.current?.focus({ preventScroll: true });
  }, [asked]);

  async function submit(e: FormEvent) {
    e.preventDefault();
    if (saving) return;
    setSaving(true);
    setError(null);
    try {
      await save({ handle: name });
      onClose();
    } catch (problem) {
      setError((problem as Error).message);
      setSaving(false);
      box.current?.focus();
    }
  }

  return (
    <form className="name-card" data-away={away || undefined} aria-labelledby="name-card-title" onSubmit={submit} onKeyDown={(e) => e.key === "Escape" && onClose()}>
      <h2 id="name-card-title">What should we call you?</h2>
      <input
        ref={box}
        className="field"
        value={name}
        onChange={(e) => {
          setError(null);
          onType(cleanName(e.target.value));
        }}
        placeholder="your_name"
        aria-label="Your name"
        aria-describedby="name-card-note"
        aria-invalid={!!error || undefined}
        autoCapitalize="none"
        autoComplete="off"
        spellCheck={false}
      />
      <p id="name-card-note" role={error ? "alert" : undefined} className={error ? "said-error" : undefined}>{error ?? "3 to 24 letters, numbers or _"}</p>
      <div>
        <Button type="submit" disabled={saving || !HANDLE_RE.test(name)}>{saving ? "Saving…" : "Save"}</Button>
        <Button type="button" variant="plain" onClick={onClose}>Not now</Button>
      </div>
    </form>
  );
}
