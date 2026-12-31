"use client";

import { useState } from "react";
import { ArrowUpRight } from "lucide-react";
import { TeamMark } from "@/components/mark";
import { OrgLink } from "@/components/organisation/org-link";
import { Button } from "@/components/ui/button";
import { Switch } from "@/components/ui/switch";
import { useWorldMutation, useWorldQuery, worldFetch } from "@/hooks/use-world";
import { isLiveSite } from "@/lib/live-site";
import { shortDate } from "@/lib/organisations";
import { ANSWERS, type Answer, type PartnerRow } from "@/lib/partners";
import { STORIES, type Story } from "@/lib/stories";

const LIST = "/api/admin/organisations";
type Change = Partial<Pick<PartnerRow, "public" | "status" | "contact" | "note">>;

const FILTERS = [
  { id: "all", label: "All", fits: () => true },
  { id: "public", label: "Public", fits: (p: PartnerRow) => p.public },
  ...(Object.keys(ANSWERS) as Answer[]).map((id) => ({ id, label: ANSWERS[id], fits: (p: PartnerRow) => !p.ours && p.status === id })),
];

/** Every organisation in the stories, what it answered, and the switch that makes it public. */
export function Partners() {
  const { data, isLoading, isError } = useWorldQuery<{ organisations: PartnerRow[] }>(["partners"], LIST);
  const [picked, pick] = useState("all");
  if (isLoading) return <i className="waiting" />;
  if (isError || !data) return <p className="partners-note">The list did not load. Sign in with an admin account and try again.</p>;
  const { fits } = FILTERS.find((f) => f.id === picked)!;
  const rows = STORIES.flatMap((story) => {
    const row = data.organisations.find((p) => p.team === story.id);
    return row && fits(row) ? [{ story, row }] : [];
  }).sort((a, b) => a.story.by.localeCompare(b.story.by));

  return (
    <>
      <p className="partners-note">
        Switch one on once they agree to partner. Their page, logo, news and trips then show on the live site. Their story stays either way.
        {!isLiveSite() && " This is a preview, so it shows all of them."}
      </p>
      <div className="kinds" role="group" aria-label="Which organisations">
        {FILTERS.map(({ id, label, fits }) => (
          <button key={id} type="button" aria-pressed={picked === id} onClick={() => pick(id)}>
            <b>{label}</b> <span>{data.organisations.filter(fits).length}</span>
          </button>
        ))}
      </div>
      {rows.length ? <ul className="partners">{rows.map((r) => <Row key={r.story.id} {...r} />)}</ul> : <p className="partners-note">None yet.</p>}
    </>
  );
}

function Row({ story, row }: { story: Story; row: PartnerRow }) {
  const save = useWorldMutation((change: Change) => worldFetch(LIST, { method: "PATCH", body: { team: story.id, ...change } }), [["world", "partners"], ["forum", "official"]]);
  // What was tapped shows at once, and goes back when it does not save.
  const now = save.isPending ? { ...row, ...save.variables } : row;
  const site = story.site ?? story.url;
  return (
    <li>
      <TeamMark team={story} />
      <div className="partner-who">
        <OrgLink id={story.id}><b>{story.by}</b></OrgLink>
        <small>
          {story.cat}
          {site && <a href={site} target="_blank" rel="noopener noreferrer">Website <ArrowUpRight aria-hidden="true" /></a>}
        </small>
      </div>
      {row.ours ? (
        <span className="partner-answer">Ours</span>
      ) : (
        <select className="field partner-answer" aria-label={`What ${story.by} answered`} value={now.status} disabled={save.isPending} onChange={(e) => save.mutate({ status: e.target.value as Answer })}>
          {Object.entries(ANSWERS).map(([id, label]) => <option key={id} value={id}>{label}</option>)}
        </select>
      )}
      <label className="partner-switch">
        <span>{now.public ? "Public" : "Hidden"}</span>
        <Switch checked={now.public} disabled={row.ours || save.isPending} aria-label={`Show ${story.by} on the live site`} onCheckedChange={(on) => save.mutate({ public: on })} />
      </label>
      {!row.ours && <Notes row={row} saving={save.isPending} onSave={(change) => save.mutate(change)} />}
      {save.isError && <p role="alert" className="said-error">{(save.error as Error).message || "That did not save. Try again."}</p>}
    </li>
  );
}

/** Who to write to, and what was said. Only admins see this. */
function Notes({ row, saving, onSave }: { row: PartnerRow; saving: boolean; onSave: (change: Change) => void }) {
  const [contact, setContact] = useState(row.contact);
  const [note, setNote] = useState(row.note);
  const changed = contact.trim() !== row.contact || note.trim() !== row.note;
  return (
    <details>
      <summary>{row.contact || row.note ? [row.contact, row.note].filter(Boolean).join(". ") : "Add a contact or a note"}</summary>
      <form
        className="form form-bare"
        onSubmit={(e) => {
          e.preventDefault();
          onSave({ contact: contact.trim(), note: note.trim() });
        }}
      >
        <label className="form-wide">Who to write to<input value={contact} maxLength={200} onChange={(e) => setContact(e.target.value)} placeholder="A name and an email" /></label>
        <label className="form-wide">Notes<textarea value={note} maxLength={2000} rows={2} onChange={(e) => setNote(e.target.value)} placeholder="What you asked, and what they said" /><small>Only admins see this.</small></label>
        <Button type="submit" variant="plain" disabled={!changed || saving}>{changed ? "Save" : "Saved"}</Button>
        {row.changedAt && <small>Last changed by {row.changedBy}, {shortDate(row.changedAt.slice(0, 10))}.</small>}
      </form>
    </details>
  );
}
