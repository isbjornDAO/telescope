"use client";

import { useState } from "react";
import dynamic from "next/dynamic";
import { usePathname } from "next/navigation";

const Television = dynamic(() => import("./television").then((m) => m.Television), { ssr: false });

/**
 * One television for the whole site. It fills the TV page. When somebody pops the picture out it stays on, so they can
 * read and talk on any other page while they watch. Nothing of it loads before that.
 */
export function TvEverywhere() {
  const home = usePathname() === "/tv";
  const [out, setOut] = useState(false);
  return home || out ? <Television home={home} out={out} onOut={setOut} /> : null;
}
