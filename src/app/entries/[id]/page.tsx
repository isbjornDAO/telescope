"use client";

import { useState, type FormEvent } from "react";
import Link from "next/link";
import { useParams } from "next/navigation";
import { ArrowLeft } from "lucide-react";
import { Button, buttonVariants } from "@/components/ui/button";
import { useWorldQuery, useWorldMutation, worldFetch } from "@/hooks/use-world";
import { ErrorBlock, KIND, StatusBadge, fmtDate } from "@/components/world/primitives";
import { WorldGate } from "@/components/world/world-gate";
import { ago } from "@/lib/ago";

interface Entry {
  id: string;
  tournament: string;
  status: string;
  title: string;
  summary?: string;
  body?: string | null;
  url?: string | null;
  repoUrl?: string | null;
  deployedOn?: string | null;
  blind?: boolean;
  ethicsStatement?: string | null;
  roadmap?: { milestone: string; due?: string; done?: boolean }[] | null;
  metrics?: { label: string; value: number | string; at: string }[] | null;
  meaningfulTxDefinition?: string | null;
  isVictor?: boolean;
  finalScore?: number | null;
  season: { number: number; name: string; status: string };
  crew?: { name: string; slug: string; region: { name: string; slug: string } | null; members: string[] } | null;
  faction?: { name: string; slug: string } | null;
  region?: { name: string; slug: string } | null;
  author?: string;
  feedback?: { id: string; body: string; by: string; at: string }[];
  reviewSummary?: Record<string, unknown> | null;
  retention?: { day0: number | null; day90: number | null; ratio: number | null; vested: number | null; reports: { activeCount: number; walletCount: number; reportedAt: string }[] };
  mine?: boolean;
}

/** "medianScore" reads as "median score". */
const said = (key: string) => key.replace(/([A-Z])/g, " $1").toLowerCase().replace(/^./, (c) => c.toUpperCase());
const plain = (v: unknown) => (typeof v === "number" ? Math.round(v * 100) / 100 : typeof v === "boolean" ? (v ? "yes" : "no") : typeof v === "string" ? v : null);

export default function EntryPage() {
  const { id } = useParams();
  const { data, isLoading, error, refetch } = useWorldQuery<Entry>(["entry", id], `/api/world/entries/${id}`);

  if (isLoading) return <i className="waiting" aria-label="Loading" />;
  if (error || !data) return <ErrorBlock error={error} />;

  const editable = data.mine && data.season.status !== "CLOSED";
  const by = [data.crew?.name, data.faction?.name, data.region?.name, data.author].filter(Boolean).join(", ");
  const panel = Object.entries(data.reviewSummary ?? {}).filter(([, v]) => plain(v) !== null);
  const patch = (body: Record<string, unknown>) => worldFetch(`/api/world/entries/${data.id}`, { method: "PATCH", body }).then(() => refetch());

  return (
    <div className="grid gap-6">
      <Link href={`/tournaments/${data.season.number}`} className="talk-back"><ArrowLeft aria-hidden /> {data.season.name}</Link>
      <section className="feature">
        <p>{KIND[data.tournament] ?? "Entry"} <StatusBadge status={data.isVictor ? "WINNER" : data.status} /></p>
        <h1>{data.title}</h1>
        <p className="feature-text">{data.blind ? "Reviewers read papers without a name on them. It is shown when the season ends, unless the writer keeps it private." : data.summary}</p>
        {!data.blind && by && <p>By {by}</p>}
        {(data.url || data.repoUrl) && (
          <div className="story-actions">
            {data.url && <a href={data.url} target="_blank" rel="noreferrer" className={buttonVariants()}>Try it</a>}
            {data.repoUrl && <a href={data.repoUrl} target="_blank" rel="noreferrer" className={buttonVariants({ variant: "plain" })}>See the code</a>}
          </div>
        )}
      </section>

      {!data.blind && data.tournament === "GTM" && (
        <>
          {(!!data.roadmap?.length || editable) && (
            <section className="lines">
              <h2>What comes next</h2>
              <ul>
                {(data.roadmap ?? []).map((m) => (
                  <li key={m.milestone}><b>{m.milestone}</b><span>{m.done ? "Done" : m.due}</span></li>
                ))}
              </ul>
              {editable && (
                <Lines
                  label="One step per line. Put [x] in front when it is done."
                  start={(data.roadmap ?? []).map((m) => `${m.done ? "[x] " : ""}${m.milestone}`).join("\n")}
                  button="Save the plan"
                  save={(text) => patch({ roadmap: text.split("\n").map((l) => l.trim()).filter(Boolean).map((l) => ({ milestone: l.replace(/^\[x\]\s*/i, ""), done: /^\[x\]/i.test(l) })) })}
                />
              )}
            </section>
          )}
          {(!!data.metrics?.length || editable) && (
            <section className="lines">
              <h2>How it is doing</h2>
              {data.meaningfulTxDefinition && <p>Real use means: {data.meaningfulTxDefinition}</p>}
              <ul>
                {(data.metrics ?? []).slice().reverse().map((m) => (
                  <li key={`${m.label}${m.at}`}><b>{m.value} {m.label}</b><span>{fmtDate(m.at)}</span></li>
                ))}
              </ul>
              {editable && <AddNumber save={(label, value) => patch({ metricsAppend: [{ label, value }] })} />}
            </section>
          )}
          {data.retention && (data.retention.day0 !== null || data.mine) && (
            <section className="lines">
              <h2>Still used after 90 days</h2>
              <p>{data.retention.day0 ?? 0} people at the start, {data.retention.day90 ?? "not counted yet"} after 90 days.</p>
              {data.mine && (
                <Lines
                  label="Accounts that used it in the last 30 days, one per line"
                  button="Send"
                  save={async (text) => {
                    const r = await worldFetch<{ activeCount: number; walletCount: number }>(`/api/world/entries/${data.id}/retention`, { method: "POST", body: { wallets: text.split(/[\s,]+/).filter(Boolean) } });
                    return `${r.walletCount} sent, ${r.activeCount} counted.`;
                  }}
                />
              )}
            </section>
          )}
        </>
      )}

      {!data.blind && data.tournament !== "GTM" && data.body && <section className="lines paper"><h2>{data.tournament === "RESEARCH_PAPERS" ? "The paper" : "The plan"}</h2><p>{data.body}</p></section>}
      {!data.blind && data.tournament === "LOCAL_SYSTEMS" && data.ethicsStatement && <section className="lines paper"><h2>Who it could harm, and how that is avoided</h2><p>{data.ethicsStatement}</p></section>}

      {panel.length > 0 && (
        <section className="lines">
          <h2>What the panel said</h2>
          <ul>{panel.map(([k, v]) => <li key={k}><b>{plain(v)}</b><span>{said(k)}</span></li>)}</ul>
        </section>
      )}

      {data.tournament !== "RESEARCH_PAPERS" && (
        <section className="talk lines">
          <h2>What people say</h2>
          <WorldGate message="Sign in to say what worked."><Say entryId={data.id} said={refetch} /></WorldGate>
          <div className="stream">
            {(data.feedback ?? []).map((f) => (
              <article key={f.id} className="said">
                <p className="said-by"><b>{f.by}</b><time dateTime={f.at}>{ago(f.at)}</time></p>
                <p className="words whitespace-pre-wrap">{f.body}</p>
              </article>
            ))}
          </div>
        </section>
      )}
    </div>
  );
}

/** A box of text with one button. */
function Lines({ label, start = "", button, save }: { label: string; start?: string; button: string; save: (text: string) => Promise<unknown> }) {
  const [text, setText] = useState(start);
  const send = useWorldMutation(async () => save(text));
  return (
    <form className="form" onSubmit={(e) => { e.preventDefault(); send.mutate(undefined); }}>
      <label className="form-wide">{label}<textarea value={text} onChange={(e) => setText(e.target.value)} rows={4} /></label>
      {send.error && <p role="alert" className="said-error form-wide">{(send.error as Error).message}</p>}
      {send.isSuccess && <p role="status" className="form-wide">{typeof send.data === "string" ? send.data : "Saved."}</p>}
      <Button type="submit" variant="plain" disabled={send.isPending || !text.trim()}>{button}</Button>
    </form>
  );
}

function AddNumber({ save }: { save: (label: string, value: string | number) => Promise<unknown> }) {
  const send = useWorldMutation(async (form: HTMLFormElement) => {
    const f = new FormData(form);
    const value = String(f.get("value"));
    await save(String(f.get("label")), isNaN(Number(value)) ? value : Number(value));
    form.reset();
  });
  return (
    <form className="form" onSubmit={(e: FormEvent<HTMLFormElement>) => { e.preventDefault(); send.mutate(e.currentTarget); }}>
      <label>What<input name="label" required placeholder="people using it" /></label>
      <label>How many<input name="value" required placeholder="120" /></label>
      {send.error && <p role="alert" className="said-error form-wide">{(send.error as Error).message}</p>}
      <Button type="submit" variant="plain" disabled={send.isPending}>Add</Button>
    </form>
  );
}

function Say({ entryId, said }: { entryId: string; said: () => void }) {
  const [body, setBody] = useState("");
  const post = useWorldMutation(async () => {
    await worldFetch(`/api/world/entries/${entryId}/feedback`, { method: "POST", body: { body } });
    setBody("");
    said();
  });
  return (
    <form className="talk-write" onSubmit={(e) => { e.preventDefault(); post.mutate(undefined); }}>
      <div className="say-box say">
        <textarea value={body} onChange={(e) => setBody(e.target.value)} rows={2} placeholder="What worked, and what broke?" aria-label="What worked, and what broke?" />
        <div className="say-tools"><Button type="submit"  disabled={post.isPending || body.trim().length < 3}>{post.isPending ? "Posting…" : "Post"}</Button></div>
      </div>
      {post.error && <p role="alert" className="said-error">{(post.error as Error).message}</p>}
    </form>
  );
}
