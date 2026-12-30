import Image from "next/image";
import type { ReactNode } from "react";
import { PhotoCredit } from "@/components/stories/story-photo";
import { satUrl } from "@/lib/sightings";

/** Something to say or do, over a real satellite photo. What an empty page shows instead of an empty box. */
export function PhotoPanel({ photo, children }: { photo: string; children: ReactNode }) {
  return (
    <section className="photo-panel">
      <Image src={satUrl(photo)} alt="" fill sizes="(min-width: 1120px) 1080px, 100vw" />
      <div>
        {children}
        <PhotoCredit story={{ id: photo }} />
      </div>
    </section>
  );
}
