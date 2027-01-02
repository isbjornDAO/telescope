/* eslint-disable @next/next/no-img-element */
"use client";

import { useState } from "react";
import { Play } from "lucide-react";
import { satThumb, satUrl } from "@/lib/sightings";
import { pictureOf } from "@/lib/videos";

/** The video's own still picture, or the place it is about seen from above, or a plain sky. A large one shows its small one until it is here. */
export function Still({ url, photo, play, large }: { url?: string | null; photo?: string | null; /** It can be watched now. */ play?: boolean; large?: boolean }) {
  const [failed, setFailed] = useState(false);
  const picture = (!failed && pictureOf(url)) || (photo && (large ? satUrl : satThumb)(photo));
  return <span className="still" style={large && photo ? { backgroundImage: `url(${satThumb(photo)})` } : undefined}>{picture && <img src={picture} alt="" loading="lazy" onError={() => setFailed(true)} />}{play && <Play aria-hidden="true" />}</span>;
}
