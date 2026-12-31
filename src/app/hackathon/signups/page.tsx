"use client";

import { WorldGate } from "@/components/world/world-gate";
import { RetroBox, WorldPage, fmtDate } from "@/components/world/primitives";
import { useWorldQuery } from "@/hooks/use-world";
import { csvCell } from "@/lib/hackathon";

interface Signup {
  id: string;
  kind: string;
  name: string;
  email: string;
  note: string | null;
  link: string | null;
  shareWithSponsors: boolean;
  createdAt: string;
}

const COLUMNS = ["createdAt", "kind", "name", "email", "note", "link", "shareWithSponsors"] as const;

function List() {
  const { data, error, isLoading } = useWorldQuery<Signup[]>(["hackathon-signups"], "/api/hackathon", { retry: false });
  if (isLoading) return <p className="text-sm">Loading…</p>;
  if (error) return <p className="text-sm text-red-600">{(error as Error).message}</p>;
  const rows = data ?? [];

  function download() {
    const csv = [COLUMNS.join(","), ...rows.map((r) => COLUMNS.map((c) => csvCell(r[c])).join(","))].join("\n");
    const url = URL.createObjectURL(new Blob([csv], { type: "text/csv" }));
    const a = document.createElement("a");
    a.href = url;
    a.download = "hackathon-signups.csv";
    a.click();
    URL.revokeObjectURL(url);
  }

  return (
    <RetroBox
      title={`${rows.length} sign-ups`}
      actions={
        <button type="button" onClick={download} disabled={rows.length === 0} className="retro-btn-blue text-xs px-3 py-1 font-bold">
          Download CSV
        </button>
      }
    >
      {rows.length === 0 && <p className="text-sm">Nobody yet.</p>}
      <ul className="divide-y divide-zinc-200 dark:divide-zinc-800">
        {rows.map((r) => (
          <li key={r.id} className="py-3 text-sm break-words">
            <div className="flex flex-wrap items-center gap-2">
              <span className="retro-profile-tag">{r.kind.toLowerCase()}</span>
              <span className="font-bold">{r.name}</span>
              <a href={`mailto:${r.email}`} className="text-[#2689BF] hover:underline">{r.email}</a>
              <span className="text-xs text-muted-foreground">{fmtDate(r.createdAt)}</span>
              {r.shareWithSponsors && <span className="text-xs text-muted-foreground">open to sponsors</span>}
            </div>
            {r.note && <p className="mt-1 whitespace-pre-wrap">{r.note}</p>}
            {r.link && (
              <a href={r.link} target="_blank" rel="noopener noreferrer" className="text-xs text-[#2689BF] hover:underline">
                {r.link}
              </a>
            )}
          </li>
        ))}
      </ul>
    </RetroBox>
  );
}

export default function HackathonSignupsPage() {
  return (
    <WorldPage title="Hackathon sign-ups" subtitle="Organizers only.">
      <WorldGate>
        <List />
      </WorldGate>
    </WorldPage>
  );
}
