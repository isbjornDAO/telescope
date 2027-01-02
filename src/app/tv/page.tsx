import type { Metadata } from "next";

export const metadata: Metadata = { title: "TV", description: "Climate TV. Real footage of polar bears, ice, oceans and northern lights, always on." };

/** The television itself is in the layout (`tv-everywhere.tsx`), so it can stay on while somebody looks at another page. */
export default function TvPage() {
  return <h1 className="sr-only">TV</h1>;
}
