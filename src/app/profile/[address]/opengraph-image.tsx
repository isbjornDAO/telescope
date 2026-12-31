import { ImageResponse } from "next/og";
import { siteConfig } from "@/lib/site";
import { nameInLink } from "./name";

export const runtime = "edge";
export const alt = siteConfig.name;
export const size = { width: 1200, height: 630 };
export const contentType = "image/png";

/** The picture a shared link shows: whose page it is, under the night sky. It asks for nothing about them. */
export default function Image({ params }: { params: { address: string } }) {
  return new ImageResponse(
    (
      <div style={{ display: "flex", flexDirection: "column", justifyContent: "flex-end", width: "100%", height: "100%", padding: 80, background: "linear-gradient(to bottom, #0e1a3f, #2f6fa8)", color: "#fff" }}>
        <div style={{ fontSize: 88, fontWeight: 700 }}>{nameInLink(params.address)}</div>
        <div style={{ marginTop: 16, fontSize: 40, color: "#ffd36b" }}>on Telescope</div>
      </div>
    ),
    size
  );
}
