"use client";

import { useEffect, useRef, useState } from "react";
import { QrCode } from "lucide-react";
import type QRCodeStyling from "qr-code-styling";
import { Button } from "@/components/ui/button";

/** A code to print and stick up. Scanning it opens this story. */
export function StorySticker({ storyId }: { storyId: string }) {
  const [open, setOpen] = useState(false);
  const [failed, setFailed] = useState(false);
  const box = useRef<HTMLDivElement>(null);
  const code = useRef<QRCodeStyling | null>(null);

  useEffect(() => {
    const el = box.current;
    if (!open || !el) return;
    let live = true;
    import("qr-code-styling")
      .then(({ default: QR }) => {
        if (!live) return;
        code.current = new QR({
          width: 600,
          height: 600,
          type: "svg",
          data: `${location.origin}/stories/${storyId}`,
          margin: 24,
          dotsOptions: { type: "rounded", color: "#2453a8" },
          cornersSquareOptions: { type: "extra-rounded" },
          cornersDotOptions: { type: "dot" },
          backgroundOptions: { color: "#ffffff" },
        });
        code.current.append(el);
      })
      .catch(() => live && setFailed(true));
    return () => {
      live = false;
      el.replaceChildren();
    };
  }, [open, storyId]);

  return (
    <>
      <Button
        type="button"
        aria-expanded={open}
        onClick={() => setOpen((v) => !v)}
        variant="plain" className="px-4 min-h-11 text-sm font-bold gap-2"
      >
        <QrCode className="h-4 w-4" /> Sticker
      </Button>
      {open && (
        <div className="retro-box basis-full p-4 flex flex-wrap items-center gap-4">
          <div ref={box} role="img" aria-label="Code that opens this story" className="h-40 w-40 [&>svg]:h-full [&>svg]:w-full" />
          <div className="space-y-2">
            <p className="text-sm">{failed ? "The code didn't load. Close this and try again." : "Print it, stick it up. Scanning opens this story."}</p>
            <Button
              type="button"
              onClick={() => code.current?.download({ name: `telescope-${storyId}`, extension: "png" })}
              className="px-4 min-h-10 text-xs font-bold"
            >
              Download
            </Button>
          </div>
        </div>
      )}
    </>
  );
}
