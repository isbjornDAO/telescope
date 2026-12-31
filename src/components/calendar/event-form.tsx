"use client";

import { useState } from "react";
import { Button } from "@/components/ui/button";
import { Dialog, DialogContent, DialogDescription, DialogTitle } from "@/components/ui/dialog";
import { useWorldMutation, useWorldSession, worldFetch } from "@/hooks/use-world";
import type { EventView } from "@/lib/forum/types";
import { STORIES } from "@/lib/stories";

const LENGTHS = [[30, "30 minutes"], [45, "45 minutes"], [60, "1 hour"], [90, "An hour and a half"], [120, "2 hours"], [180, "3 hours"], [360, "6 hours"]] as const;
const pad = (n: number) => String(n).padStart(2, "0");
/** What a date box wants: the visitor's own time, without a zone. */
const local = (d: Date) => `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}T${pad(d.getHours())}:${pad(d.getMinutes())}`;
const lasts = (e?: EventView) => (e ? Math.round((Date.parse(e.endsAt) - Date.parse(e.startsAt)) / 60_000) : 60);

/** Put a live event on the calendar, or change one. For admins and verified people; the server checks again. */
export function EventWindow({ event, onClose, onDone }: { event?: EventView; onClose: () => void; onDone: (saved: EventView) => void }) {
  const { me } = useWorldSession();
  const save = useWorldMutation(async (body: Record<string, unknown>) => {
    const saved = await worldFetch<{ event: EventView }>(event ? `/api/events/${event.id}` : "/api/events", { method: event ? "PUT" : "POST", body });
    onDone(saved.event);
    onClose();
  }, []);
  const lengths = LENGTHS.some(([m]) => m === lasts(event)) ? LENGTHS : [[lasts(event), `${lasts(event)} minutes`] as const, ...LENGTHS];
  return (
    <Dialog open onOpenChange={(on) => !on && onClose()}>
      <DialogContent className="happening project-window">
        <DialogTitle>{event ? "Change the event" : "Add a live event"}</DialogTitle>
        <DialogDescription className="happening-text">The stream plays on the calendar, with everyone&apos;s questions beside it.</DialogDescription>
        <form
          className="form form-bare"
          onSubmit={(e) => {
            e.preventDefault();
            const form = new FormData(e.currentTarget);
            const said = (name: string) => String(form.get(name) ?? "").trim();
            save.mutate({
              title: said("title"),
              text: said("text"),
              startsAt: new Date(said("startsAt")).toISOString(),
              minutes: Number(said("minutes")),
              guest: said("guest") || null,
              team: said("team") || null,
              streamUrl: said("streamUrl") || null,
            });
          }}
        >
          <label className="form-wide">Name<input name="title" required minLength={3} maxLength={120} defaultValue={event?.title} placeholder="Ask the people counting coal mine methane" /></label>
          <label>When, in your time<input name="startsAt" type="datetime-local" required defaultValue={event && local(new Date(event.startsAt))} min={event ? undefined : local(new Date())} /></label>
          <label>How long<select name="minutes" defaultValue={lasts(event)}>{lengths.map(([m, name]) => <option key={m} value={m}>{name}</option>)}</select></label>
          <label className="form-wide">Link to the stream<input name="streamUrl" type="url" defaultValue={event?.streamUrl ?? ""} placeholder="https://" /><small>YouTube, Twitch, Vimeo or X. You can add it later, or leave it out and answer in writing.</small></label>
          <label>Who is on<input name="guest" maxLength={120} defaultValue={event?.guest ?? ""} /></label>
          {me?.isAdmin && (
            <label>
              Their project
              <select name="team" defaultValue={event?.team ?? ""}>
                <option value="">None of these</option>
                {STORIES.map((s) => <option key={s.id} value={s.id}>{s.by}</option>)}
              </select>
            </label>
          )}
          <label className="form-wide">What is it about?<textarea name="text" required minLength={10} maxLength={2000} rows={3} defaultValue={event?.text} /></label>
          {save.isError && <p role="alert" className="said-error form-wide">{(save.error as Error).message || "That did not save. Try again."}</p>}
          <Button type="submit" disabled={save.isPending}>{save.isPending ? "Saving…" : event ? "Save" : "Add it"}</Button>
        </form>
      </DialogContent>
    </Dialog>
  );
}

export function CancelEvent({ id, onDone }: { id: string; onDone: () => void }) {
  const [sure, setSure] = useState(false);
  const cancel = useWorldMutation(async () => {
    await worldFetch(`/api/events/${id}`, { method: "DELETE" });
    onDone();
  }, []);
  return (
    <Button type="button" variant={sure ? "danger" : "plain"} disabled={cancel.isPending} onClick={() => (sure ? cancel.mutate(undefined) : setSure(true))}>
      {sure ? "Yes, cancel it" : "Cancel the event"}
    </Button>
  );
}
