"use client";

import { Tick } from "@/components/tick";
import { useAgreed, useConfirmed } from "@/hooks/use-forum";

/** The organisation tick, once somebody who works there is verified. Nothing until then. */
export function OrgTick({ id, size }: { id: string; size?: number }) {
  return useConfirmed()?.includes(id) ? <Tick kind="org" size={size} /> : null;
}

/** Says plainly that nobody there has confirmed the page yet. */
export function NotConfirmed({ id, name }: { id: string; name: string }) {
  return useConfirmed()?.includes(id) ? null : <>Not confirmed by {name} yet.</>;
}

/** On a preview: what the live site does with this page until they agree. */
export function NotPublicYet({ id }: { id: string }) {
  const agreed = useAgreed();
  return !agreed || agreed.includes(id) ? null : <>Only on this preview: the live site shows this page once they agree.</>;
}
