"use client";

import dynamic from "next/dynamic";
import { SIGHTINGS } from "@/lib/sightings";

const Land = dynamic(() => import("./land"), { ssr: false });

/** An organisation's own landscape: real heights under a real satellite photo, in 3D. */
export function Landscape({ id, stretch, label }: { id: string; stretch: number; label: string }) {
  return (
    <div className="org-land">
      <Land id={id} stretch={stretch} label={label} point={SIGHTINGS[id].point} />
    </div>
  );
}
