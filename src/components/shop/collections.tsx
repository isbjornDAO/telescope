"use client";

import Image from "next/image";
import Link from "next/link";
import { Plus } from "lucide-react";
import { Mark } from "@/components/mark";
import { lookOf } from "@/components/projects/topics";
import { Button, buttonVariants } from "@/components/ui/button";
import { useWorldQuery } from "@/hooks/use-world";
import { inPieces, type CollectionCard, type Maker } from "@/lib/collections";

export const COLLECTIONS_KEY = ["world", "collections"];

/** Somebody's own picture: ours are made small on the way, theirs come as they are. */
export const Art = ({ src, sizes, first }: { src: string; sizes: string; first?: boolean }) => <Image src={src} alt="" fill sizes={sizes} priority={first} unoptimized={!src.startsWith("/")} />;

export const MakerMark = ({ by }: { by: Maker }) => <Mark title={by.name} tone={lookOf(by.topic).tone} emoji={by.emoji} logo={by.logo} />;

const STANDING = { waiting: "Waiting", refused: "Not in the shop", shown: null };

/** A collection as its card: the cover, a few of its pictures, whose it is, and how many there are. */
export function CardFace({ card: c }: { card: CollectionCard }) {
  const note = c.example ? "Example" : STANDING[c.status];
  return (
    <>
      <span className="card-cover">
        {c.cover && <Art src={c.cover} sizes="(min-width: 900px) 392px, 50vw" />}
        <span className="card-few">{c.few.map((src, i) => <span key={i}><Art src={src} sizes="56px" /></span>)}</span>
      </span>
      <MakerMark by={c.by} />
      <span className="card-name"><b>{c.name}</b><small>By {c.by.name}</small></span>
      <span className="card-count">{inPieces(c.count)}{note && <small>{note}</small>}</span>
    </>
  );
}

/** Every collection, and the way in for the next one. */
export function Collections() {
  const { data, isError, refetch } = useWorldQuery<{ collections: CollectionCard[] }>(["collections"], "/api/shop/collections", { staleTime: 60_000 });
  const cards = data?.collections;
  return (
    <section className="shop-collections" aria-labelledby="collections">
      <header>
        <h2 id="collections">{cards && !cards.length ? "Your project can have a collection here" : "Collections"}</h2>
        <Link href="/shop/new" className={buttonVariants()}><Plus aria-hidden="true" /> Create a collection</Link>
      </header>
      {isError ? (
        <p>Collections did not load. <Button type="button" variant="link" onClick={() => void refetch()}>Try again</Button></p>
      ) : !cards ? (
        <ul className="cards" aria-busy="true">{[1, 2, 3].map((i) => <li key={i}><i className="waiting" /></li>)}</ul>
      ) : (
        cards.length > 0 && <ul className="cards">{cards.map((c) => <li key={c.slug}><Link href={`/shop/${c.slug}`} className="card"><CardFace card={c} /></Link></li>)}</ul>
      )}
    </section>
  );
}
