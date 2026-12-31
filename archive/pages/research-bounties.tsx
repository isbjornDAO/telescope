"use client";

import { useState, type FormEvent } from "react";
import Link from "next/link";
import { BuildPageShell } from "@/components/build/build-page-shell";
import { PhotoPanel } from "@/components/photo-panel";
import { WorldGate } from "@/components/world/world-gate";
import { useDraft } from "@/hooks/use-draft";
import { useWorldMutation, useWorldQuery, worldFetch } from "@/hooks/use-world";
import { shortDate } from "@/lib/organisations";
import { wordCount } from "@/lib/world/research";

interface Question { id: string; number: number; question: string; deadline: string; bounty: string; category: string | null }
interface Live extends Question { terms: string; minWordCount: number; journey: { name: string } | null; entries: number }
interface Closed extends Question { closedAt: string | null; entries: number }

const day = (iso: string) => shortDate(iso.slice(0, 10));
const papers = (n: number) => (n === 1 ? "1 paper" : `${n} papers`);

export default function ResearchPage() {
  const { data, isPending, isError, refetch } = useWorldQuery<{ live: Live | null; queued: Question[]; archive: Closed[] }>(["research"], "/api/world/research");
  const [writing, setWriting] = useState(false);
  const live = data?.live;

  return (
    <BuildPageShell title="Research" description="One climate question at a time. Write the best answer and win the bounty.">
      {isPending && <i className="waiting" aria-label="Loading the question" />}
      {isError && (
        <div className="nothing">
          <p>The question did not load.</p>
          <button type="button" className="retro-btn retro-btn-gray" onClick={() => refetch()}>Try again</button>
        </div>
      )}

      {live && (
        <section className="feature">
          <p>Open until {day(live.deadline)}</p>
          <h2>{live.question}</h2>
          <dl>
            <div><dt>Bounty</dt><dd>{live.bounty}</dd></div>
            <div><dt>Papers so far</dt><dd>{live.entries}</dd></div>
            <div><dt>At least</dt><dd>{live.minWordCount.toLocaleString("en-GB")} words</dd></div>
          </dl>
          <p className="feature-text">{live.terms}</p>
          {live.journey && <p>Part of {live.journey.name}.</p>}
          <button type="button" className="sun-button" onClick={() => setWriting((v) => !v)} aria-expanded={writing}>
            {writing ? "Close" : "Write a paper"}
          </button>
        </section>
      )}
      {live && writing && (
        <WorldGate message="Sign in to send a paper.">
          <Paper live={live} onDone={() => { setWriting(false); refetch(); }} />
        </WorldGate>
      )}

      {data && !live && (
        <PhotoPanel photo="coral">
          <h2>What should we find out?</h2>
          <p>No question is open right now.{data.queued.length > 0 && " The next one is below."} Say yours in Community and it can be the next.</p>
          <Link href="/community?board=tech" className="sun-button">Suggest a question</Link>
        </PhotoPanel>
      )}

      {data && data.queued.length > 0 && (
        <section className="lines">
          <h2>Next questions</h2>
          <ul>
            {data.queued.map((q) => (
              <li key={q.id}><b>{q.question}</b><span>{q.bounty}, closes {day(q.deadline)}</span></li>
            ))}
          </ul>
        </section>
      )}
      {data && data.archive.length > 0 && (
        <section className="lines">
          <h2>Answered</h2>
          <ul>
            {data.archive.map((q) => (
              <li key={q.id}><b>{q.question}</b><span>{papers(q.entries)}, {q.bounty}{q.closedAt && `, closed ${day(q.closedAt)}`}</span></li>
            ))}
          </ul>
        </section>
      )}
    </BuildPageShell>
  );
}

function Paper({ live, onDone }: { live: Live; onDone: () => void }) {
  const [body, setBody] = useDraft(`paper:${live.id}`);
  const words = wordCount(body);
  const send = useWorldMutation(async (paper: { title: string; summary: string; body: string }) => {
    await worldFetch("/api/world/research/submit", { method: "POST", body: paper });
    setBody("");
    onDone();
  });
  const submit = (e: FormEvent<HTMLFormElement>) => {
    e.preventDefault();
    const form = new FormData(e.currentTarget);
    send.mutate({ title: String(form.get("title")), summary: String(form.get("summary")), body });
  };
  return (
    <form className="form" onSubmit={submit}>
      <label className="form-wide">Title<input name="title" required minLength={3} /></label>
      <label className="form-wide">In a sentence or two<textarea name="summary" required minLength={10} rows={2} /></label>
      <label className="form-wide">
        Your paper
        <textarea value={body} onChange={(e) => setBody(e.target.value)} required rows={14} />
        <small>{words.toLocaleString("en-GB")} of at least {live.minWordCount.toLocaleString("en-GB")} words. Kept in this tab while you write.</small>
      </label>
      <p className="fine form-wide">Reviewers don&apos;t see who wrote it. Names are shown when the question closes.</p>
      {send.isError && <p role="alert" className="said-error form-wide">{(send.error as Error).message || "That did not send. Try again."}</p>}
      <button type="submit" disabled={send.isPending || words < live.minWordCount} className="sun-button">{send.isPending ? "Sending…" : "Send it"}</button>
    </form>
  );
}
