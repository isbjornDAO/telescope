"use client";

import { memo } from "react";
import Image from "next/image";
import { avax, dollars } from "@/lib/market/money";
import { nameOf, pictureOf } from "@/lib/market/puppets";
import type { Price, Sale } from "@/lib/market/types";
import { groundOf } from "@/lib/shelf";

/** One of the 1,000, on its own colour until the picture is there. The file holds every drawn pixel four times over, so it is never squeezed by a server. */
export const Picture = ({ id, first }: { id: number; first?: boolean }) => (
  <Image src={pictureOf(id)} alt="" width={1024} height={1024} unoptimized priority={first} className="puppet-picture" style={{ backgroundColor: groundOf(id) }} />
);

/** "0.5 AVAX", and what that is in dollars, quieter. */
export function Money({ wei, usd }: { wei: string; usd: number | null }) {
  const inDollars = dollars(wei, usd);
  return <><b>{avax(wei)}</b>{inDollars && <small>{inDollars}</small>}</>;
}

interface CardProps {
  id: number;
  price?: Price;
  sale?: Sale;
  usd: number | null;
  onOpen: (id: number) => void;
}

/** One puppet on the shelf: its picture, its number, and what it costs or was last sold for. */
export const PuppetCard = memo(function PuppetCard({ id, price, sale, usd, onOpen }: CardProps) {
  return (
    <button type="button" className="puppet" data-puppet={id} onClick={() => onOpen(id)} aria-label={`${nameOf(id)}${price ? `, for sale at ${avax(price.price)}` : sale ? `, last sold for ${avax(sale.price)}` : ""}`}>
      <Picture id={id} />
      <b>#{id}</b>
      <span>{price ? <Money wei={price.price} usd={usd} /> : sale && <small>Last sale {avax(sale.price)}</small>}</span>
    </button>
  );
});
