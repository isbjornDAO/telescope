"use client";

import { useState, type FormEvent, type ReactNode } from "react";
import { Pencil, Plus } from "lucide-react";
import { Button, buttonVariants } from "@/components/ui/button";
import { Dialog, DialogContent, DialogTitle, DialogTrigger } from "@/components/ui/dialog";
import { useWorldMutation, useWorldQuery, worldFetch } from "@/hooks/use-world";
import type { Verified } from "@/lib/forum/authors";
import { FORUM_BOARDS } from "@/lib/forum-boards";
import { PLACES, SOCIAL_PLACES, type Socials } from "@/lib/socials";
import { STORIES } from "@/lib/stories";

/** The server names the field first ("socials.linkedin: That is not…"). People only need the sentence. */
const plainly = (error: unknown) => (error as Error).message.replace(/(^|; )[a-z]+(\.[a-z0-9]+)*: /g, (_, start) => (start ? " " : "")) || "That did not save. Try again.";

/** One small form in a window: opens from its button, saves, closes. */
function FormWindow({ button, label, look = "plain", size, title, save, done, fields }: { button: ReactNode; /** What the button does, when it is only a mark. */ label?: string; look?: "plain" | "quiet"; size?: "sm"; title: string; save: (form: FormData) => Promise<unknown>; done: (form: FormData) => void; fields: ReactNode }) {
  const [open, setOpen] = useState(false);
  const send = useWorldMutation(async (form: FormData) => {
    await save(form);
    setOpen(false);
    done(form);
  });
  const submit = (e: FormEvent<HTMLFormElement>) => {
    e.preventDefault();
    send.mutate(new FormData(e.currentTarget));
  };
  return (
    <Dialog open={open} onOpenChange={setOpen}>
      <DialogTrigger className={buttonVariants({ variant: look, size })} title={label} aria-label={label}>{button}</DialogTrigger>
      <DialogContent className="happening project-window" aria-describedby={undefined}>
        <DialogTitle>{title}</DialogTitle>
        <form className="form form-bare" onSubmit={submit}>
          {fields}
          {send.isError && <p role="alert" className="said-error form-wide">{plainly(send.error)}</p>}
          <Button type="submit" disabled={send.isPending}>{send.isPending ? "Saving…" : "Save"}</Button>
        </form>
      </DialogContent>
    </Dialog>
  );
}

const text = (form: FormData, name: string) => String(form.get(name) ?? "").trim();
const linksIn = (form: FormData) => Object.fromEntries(SOCIAL_PLACES.map((p) => [p, text(form, p)]));
const LinkFields = ({ socials }: { socials?: Socials }) => (
  <>
    {SOCIAL_PLACES.map((p) => (
      <label key={p} className={p === "website" ? "form-wide" : undefined}>{PLACES[p].name}<input name={p} defaultValue={socials?.[p] ?? ""} placeholder={PLACES[p].at ? "@name or link" : "https://"} autoComplete="off" spellCheck={false} /></label>
    ))}
  </>
);

/** Only the links, right beside where they show. */
export function EditLinks({ socials, onSaved }: { socials?: Socials; onSaved: () => void }) {
  const some = SOCIAL_PLACES.some((p) => socials?.[p]);
  return (
    <FormWindow
      button={some ? <Pencil aria-hidden="true" /> : <><Plus aria-hidden="true" /> Add links</>}
      label={some ? "Change your links" : undefined}
      look="quiet"
      title="Where else are you?"
      done={onSaved}
      save={(form) => worldFetch("/api/world/me", { method: "PATCH", body: { socials: linksIn(form) } })}
      fields={<LinkFields socials={socials} />}
    />
  );
}

const TOPICS = FORUM_BOARDS.filter((b) => !["gen", "b", "bridge"].includes(b.name)).map((b) => b.title);

export function EditProfile({ profile, onSaved }: { profile: { handle: string | null; bio: string | null; tags?: string[]; socials?: Socials }; onSaved: (handle: string) => void }) {
  const mine = profile.tags ?? [];
  const topics = Array.from(new Set([...TOPICS, ...mine]));
  return (
    <FormWindow
      button="Edit profile"
      title="Your profile"
      done={(form) => onSaved(text(form, "handle").toLowerCase())}
      save={(form) =>
        worldFetch("/api/world/me", {
          method: "PATCH",
          body: { handle: text(form, "handle").toLowerCase() || undefined, bio: text(form, "bio"), tags: form.getAll("tags").map(String).slice(0, 12), socials: linksIn(form) },
        })
      }
      fields={
        <>
          <label className="form-wide">Name<input name="handle" defaultValue={profile.handle ?? ""} required={!!profile.handle} maxLength={24} autoCapitalize="none" autoComplete="off" spellCheck={false} /></label>
          <label className="form-wide">About you<textarea name="bio" defaultValue={profile.bio ?? ""} maxLength={280} rows={3} /></label>
          <LinkFields socials={profile.socials} />
          <fieldset className="form-wide choices">
            <legend>What you care about</legend>
            {topics.map((t) => (
              <label key={t}><input type="checkbox" name="tags" value={t} defaultChecked={mine.includes(t)} /><span>{t}</span></label>
            ))}
          </fieldset>
        </>
      }
    />
  );
}

export function AddWork({ onSaved }: { onSaved: () => void }) {
  return (
    <FormWindow
      button="Add something you made"
      title="Something you made"
      done={onSaved}
      save={(form) => worldFetch("/api/world/me/proofs", { method: "POST", body: { title: text(form, "title"), kind: "SHIPPED", description: text(form, "description") || undefined } })}
      fields={
        <>
          <label className="form-wide">Name<input name="title" required maxLength={120} /></label>
          <label className="form-wide">What is it, and where can people see it?<textarea name="description" rows={3} /></label>
        </>
      }
    />
  );
}

/** Admins only. The server checks again. */
export function GiveBadge({ target, onSaved }: { target: string; onSaved: () => void }) {
  const { data = [] } = useWorldQuery<{ id: string; name: string; description: string; icon: string }[]>(["availableBadges"], "/api/admin/badges");
  return (
    <FormWindow
      button="Give a badge"
      size="sm"
      title="Give a badge"
      done={onSaved}
      save={(form) => worldFetch("/api/admin/badges", { method: "POST", body: { target, badgeId: text(form, "badge"), reason: text(form, "reason") || undefined } })}
      fields={
        <>
          <label className="form-wide">
            Badge
            <select name="badge" required defaultValue="">
              <option value="" disabled>Choose one</option>
              {data.map((b) => <option key={b.id} value={b.id}>{b.icon} {b.name}: {b.description}</option>)}
            </select>
          </label>
          <label className="form-wide">What for?<textarea name="reason" maxLength={200} rows={2} /></label>
        </>
      }
    />
  );
}

/** Admins only, after the person has shown who they work with. The server checks again. */
export function Verify({ target, verified, onSaved }: { target: string; verified: Verified | null; onSaved: () => void }) {
  return (
    <FormWindow
      button={verified ? "Change the tick" : "Verify"}
      size="sm"
      title="Verify this person"
      done={onSaved}
      save={(form) => worldFetch("/api/admin/verify", { method: "POST", body: { target, team: text(form, "team") || null, role: text(form, "role") || null } })}
      fields={
        <>
          <label className="form-wide">
            Works with
            <select name="team" defaultValue={verified?.team ?? ""}>
              <option value="">Nobody. Take the mark away</option>
              {STORIES.map((s) => <option key={s.id} value={s.id}>{s.by}</option>)}
            </select>
          </label>
          <label className="form-wide">Role<input name="role" maxLength={60} defaultValue={verified?.role ?? ""} /></label>
        </>
      }
    />
  );
}
