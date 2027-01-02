import { readFile } from "node:fs/promises";
import { join } from "node:path";
import { ImageResponse } from "next/og";
import { siteConfig } from "@/lib/site";

/** The picture that shows when somebody shares a link to Telescope. Pages with a picture of their own use that. */
export const alt = siteConfig.name;
export const size = { width: 1200, height: 630 };
export const contentType = "image/png";

export default async function Image() {
  const logo = await readFile(join(process.cwd(), "public/logos/telescope-logo-dark.svg"), "base64");
  return new ImageResponse(
    (
      <div style={{ display: "flex", flexDirection: "column", justifyContent: "flex-end", width: "100%", height: "100%", padding: 80, background: "linear-gradient(to bottom, #0e1a3f, #1f3a6b)", color: "#fff" }}>
        {/* eslint-disable-next-line @next/next/no-img-element */}
        <img src={`data:image/svg+xml;base64,${logo}`} width={626} height={120} alt="" />
        <div style={{ marginTop: 40, fontSize: 40, lineHeight: 1.35, maxWidth: 900 }}>Climate solutions that work, and the people building them.</div>
        <div style={{ marginTop: 32, fontSize: 30, color: "#ffd166" }}>By Isbjorn</div>
      </div>
    ),
    size,
  );
}
