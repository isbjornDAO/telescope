"use client";

import { useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { Profile } from "@/components/profile/layout";
import { Art, COLLECTIONS_KEY, MakerMark } from "@/components/shop/collections";
import { Facts } from "@/components/shop/front";
import { Over, walkTo } from "@/components/shop/over";
import { ask, closeOver, openOver, toCard, useAddress } from "@/components/shop/use-address";
import { Button } from "@/components/ui/button";
import { useWorldMutation, worldFetch } from "@/hooks/use-world";
import type { Collection, Maker } from "@/lib/collections";

const By = ({ by }: { by: Maker }) => <>By {by.href ? <Link href={by.href}>{by.name}</Link> : by.name}</>;

/** A project's collection: its cover, whose it is, and every picture in it. */
export function CollectionPage({ collection: c }: { collection: Collection }) {
  const asked = Number(useAddress().get("item"));
  const piece = c.pieces[asked - 1];
  return (
    <div className="shop">
      <Profile
        cover={<Art src={c.cover} sizes="(min-width: 1200px) 1200px, 100vw" first />}
        face={<MakerMark by={c.by} />}
        name={c.name}
        line={<By by={c.by} />}
        more={<p>{c.line}</p>}
        actions={!c.example && (c.yours || c.checks) && <Tend collection={c} />}
        foot={<><Facts of={[["Items", <b key="items">{c.count}</b>]]} /><p>{noteOn(c)}</p></>}
      />
      <ul className="puppets">
        {c.pieces.map((p, i) => (
          <li key={i}>
            <button type="button" className="puppet" data-item={i + 1} onClick={() => openOver({ item: i + 1 })}>
              <span className="puppet-picture"><Art src={p.picture} sizes="(min-width: 1200px) 190px, (min-width: 640px) 33vw, 50vw" first={i < 6} /></span>
              <b>{p.name}</b>
            </button>
          </li>
        ))}
      </ul>
      {piece && (
        <Over
          title={piece.name}
          className="piece-window"
          {...walkTo(((asked - 2 + c.count) % c.count) + 1, (asked % c.count) + 1, (item) => ask({ item }))}
          onClose={() => closeOver({ item: null })}
          onClosed={() => toCard(`[data-item="${asked}"]`)}
        >
          <span className="puppet-picture"><Art key={asked} src={piece.picture} sizes="560px" first /></span>
          <p><By by={c.by} />{piece.from && <small>{piece.from}</small>}</p>
        </Over>
      )}
    </div>
  );
}

const noteOn = ({ example, status, checks }: Collection) =>
  example ? "This one is an example."
    : status === "shown" ? "Not for sale yet."
    : status === "waiting" ? checks ? "Waiting for your check." : "Only you can see this until we have checked it."
    : checks ? "Not in the shop. Its maker can still see this page." : "Not in the shop. Only you can see this page.";

/** For whoever made it, and for whoever checks it. */
function Tend({ collection: { slug, status, checks, seen } }: { collection: Collection }) {
  const router = useRouter();
  const [sure, setSure] = useState(false);
  const send = useWorldMutation(async (said: "shown" | "refused" | "gone") => {
    await worldFetch(`/api/shop/collections/${slug}`, said === "gone" ? { method: "DELETE" } : { method: "PATCH", body: { status: said, seen } });
    if (said === "gone") router.push("/shop");
    router.refresh();
  }, [COLLECTIONS_KEY]);
  // It may have changed meanwhile. One press shows what is there now, with the buttons for it.
  if (send.isError) return <p role="alert" className="said-error">{(send.error as Error).message} <Button type="button" variant="link" onClick={() => { send.reset(); router.refresh(); }}>Look again</Button></p>;
  if (sure)
    return (
      <>
        <Button type="button" variant="plain" onClick={() => setSure(false)}>Keep it</Button>
        <Button type="button" variant="danger" disabled={send.isPending} onClick={() => send.mutate("gone")}>Delete for good</Button>
      </>
    );
  return (
    <>
      {checks && status !== "refused" && <Button type="button" variant="plain" disabled={send.isPending} onClick={() => send.mutate("refused")}>{status === "shown" ? "Take it down" : "Refuse"}</Button>}
      {!checks && <Button type="button" variant="plain" onClick={() => setSure(true)}>Delete</Button>}
      {checks && status !== "shown" && <Button type="button" disabled={send.isPending} onClick={() => send.mutate("shown")}>Show it in the shop</Button>}
    </>
  );
}
