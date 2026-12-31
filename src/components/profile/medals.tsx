"use client";

import { Crown, Flag, Handshake, Mic, Package, Shield, Sprout, Star, Zap, type LucideIcon } from "lucide-react";
import { Popover, PopoverContent, PopoverTrigger } from "@/components/ui/popover";

export interface Badge { id: string; title: string; desc: string; icon: string; reason?: string | null }

/** Badges are kept with an emoji. The usual ones have a drawn mark here. */
const DRAWN: Record<string, LucideIcon> = { "🏁": Flag, "🌱": Sprout, "🌟": Star, "⚡": Zap, "🎤": Mic, "🛡️": Shield, "🤝": Handshake, "📦": Package, "👑": Crown };
const HUES = [["#35c9dc", "#1766cf"], ["#ff9a62", "#cf3f4b"], ["#a9bde0", "#5f7fbd"], ["#8fce55", "#178a58"], ["#ffb52e", "#ee5f2c"], ["#b594ff", "#6552e0"]];

/** The name picks the colours, so a badge looks the same on everyone. */
const huesOf = (title: string) => HUES[Array.from(title).reduce((n, c) => (n * 31 + c.charCodeAt(0)) % 9973, 7) % HUES.length];

/** What somebody was given, as round medals. The name shows under a mouse, and a tap says what it was for. */
export function Medals({ badges }: { badges: Badge[] }) {
  return (
    <ul className="medals">
      {badges.map((b) => {
        const Icon = DRAWN[b.icon];
        return (
          <li key={b.id}>
            <Popover>
              <PopoverTrigger className="medal" title={b.title} aria-label={b.title} style={{ background: `linear-gradient(145deg, ${huesOf(b.title)})` }}>
                {Icon ? <Icon aria-hidden="true" /> : <span aria-hidden="true">{b.icon}</span>}
              </PopoverTrigger>
              <PopoverContent className="medal-words">
                <b>{b.title}</b>
                <p>{b.reason || b.desc}</p>
              </PopoverContent>
            </Popover>
          </li>
        );
      })}
    </ul>
  );
}
