"use client";

import { Button } from "@/components/ui/button";
import { WorldGate } from "@/components/world/world-gate";
import { useWorldQuery } from "@/hooks/use-world";
import { shortDate } from "@/lib/organisations";
import { csvCell, HELP, type Help } from "@/lib/tournament-signups";

interface Signup { id: string; kind: Help; name: string; email: string; note: string | null; shareWithSponsors: boolean; createdAt: string }
const COLUMNS = ["createdAt", "kind", "name", "email", "note", "shareWithSponsors"] as const;

function List() {
  const { data = [], error, isLoading } = useWorldQuery<Signup[]>(["tournament-signups"], "/api/impact/signups", { retry: false });
  if (isLoading) return <i className="waiting" aria-label="Loading" />;
  if (error) return <p className="nothing">{(error as Error).message}</p>;
  const download = () => {
    const csv = [COLUMNS.join(","), ...data.map((r) => COLUMNS.map((c) => csvCell(r[c])).join(","))].join("\n");
    const url = URL.createObjectURL(new Blob([csv], { type: "text/csv" }));
    Object.assign(document.createElement("a"), { href: url, download: "telescope-signups.csv" }).click();
    URL.revokeObjectURL(url);
  };
  return (
    <section className="lines">
      <h2>{data.length === 1 ? "1 person wrote" : `${data.length} people wrote`}</h2>
      {data.length > 0 && <Button type="button" variant="plain" onClick={download}>Download the list</Button>}
      <ul>
        {data.map((r) => (
          <li key={r.id}>
            <b>{r.name}: {HELP[r.kind] ?? r.kind}</b>
            <span><a href={`mailto:${r.email}`}>{r.email}</a>, {shortDate(r.createdAt.slice(0, 10))}{r.shareWithSponsors && ", open to sponsors"}</span>
            {r.note && <p>{r.note}</p>}
          </li>
        ))}
      </ul>
    </section>
  );
}

/** Who wants to sponsor, judge, host or hear more. Admins only: the server checks. */
export default function SignupsPage() {
  return (
    <>
      <h1 className="sr-only">Sign-ups</h1>
      <WorldGate message="Sign in with an admin account."><List /></WorldGate>
    </>
  );
}
