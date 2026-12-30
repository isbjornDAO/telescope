"use client";

import dynamic from "next/dynamic";
import { satUrl } from "@/lib/sightings";

const Land = dynamic(() => import("./land"), { ssr: false });

/** An organisation's own landscape: real heights under a real satellite photo, in 3D. */
export function Landscape({ id, stretch, label }: { id: string; stretch: number; label: string }) {
  return (
    <div className="org-land" role="img" aria-label={label} style={{ "--flat": `url(${satUrl(id)})` } as React.CSSProperties}>
      <Land id={id} stretch={stretch} />
    </div>
  );
}
