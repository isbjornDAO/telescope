"use client";

import { Tick } from "@/components/tick";
import { useConfirmed } from "@/hooks/use-forum";

/** The organisation tick, once somebody who works there is verified. Nothing until then. */
export function OrgTick({ id, size }: { id: string; size?: number }) {
  return useConfirmed()?.includes(id) ? <Tick kind="org" size={size} /> : null;
}

/** Says plainly that nobody there has confirmed the page yet. */
export function NotConfirmed({ id, name }: { id: string; name: string }) {
  return useConfirmed()?.includes(id) ? null : <>Not confirmed by {name} yet.</>;
}
