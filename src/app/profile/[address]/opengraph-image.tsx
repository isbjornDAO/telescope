import { ImageResponse } from "next/og";
import { siteConfig } from "@/lib/site";
import { displayName } from "@/lib/world/privacy";
import { findNode } from "@/lib/world/queries";

/** The picture that shows when somebody shares a profile. */
export const dynamic = "force-dynamic";
export const alt = siteConfig.name;
export const size = { width: 1200, height: 630 };
export const contentType = "image/png";

export default async function Image({ params }: { params: { address: string } }) {
  const person = await findNode(decodeURIComponent(params.address)).catch(() => null);
  const name = person ? person.handle ?? person.username ?? displayName(person) : siteConfig.name;
  return new ImageResponse(
    (
      <div style={{ display: "flex", flexDirection: "column", justifyContent: "flex-end", width: "100%", height: "100%", padding: 80, background: "linear-gradient(to bottom, #0e1a3f, #1f3a6b)", color: "#fff" }}>
        <div style={{ fontSize: name.length > 18 ? 68 : 96, lineHeight: 1.1 }}>{name}</div>
        {person?.bio && <div style={{ marginTop: 24, fontSize: 34, lineHeight: 1.4, wordBreak: "break-word" }}>{person.bio.length > 140 ? `${person.bio.slice(0, 140).trim()}…` : person.bio}</div>}
        {person && <div style={{ marginTop: 40, fontSize: 30, color: "#ffd166" }}>{siteConfig.name}</div>}
      </div>
    ),
    size,
  );
}
