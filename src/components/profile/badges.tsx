"use client";

import { useId, type ReactNode } from "react";
import { Flag, MapPin, Mountain, Sprout, type LucideIcon } from "lucide-react";
import { Panel } from "@/components/profile/layout";
import { Button } from "@/components/ui/button";
import { Popover, PopoverContent, PopoverTrigger } from "@/components/ui/popover";
import { toast } from "@/hooks/use-toast";
import { useWorldMutation, worldFetch } from "@/hooks/use-world";
import { hereBadge, isAvalanche, isHere, type Claim } from "@/lib/badge-claims";

export interface ProfileBadge { id: string; title: string; desc: string; icon: string; reason?: string | null }

/** Our own badges have a drawn mark and a colour. Ones an admin made keep the emoji they were given. */
function drawn(title: string): { Icon?: LucideIcon; colours: [string, string] } {
  if (isHere(title)) return { Icon: MapPin, colours: ["#3fc1b0", "#0f766e"] };
  if (isAvalanche(title) || title === "Avalanche wallet age") return { Icon: Mountain, colours: ["#ff7a7a", "#c81e3a"] };
  if (title === "Competitor") return { Icon: Flag, colours: ["#ffb648", "#c2620a"] };
  if (title === "Still building") return { Icon: Sprout, colours: ["#6fcf6a", "#227a3b"] };
  return { colours: ["#8b9cf7", "#4650c4"] };
}

/** The same star as the verified tick, so every badge and trophy belongs to one family. */
export function Star({ colours, children }: { colours: [string, string]; children: ReactNode }) {
  const id = useId();
  return (
    <span className="badge-mark" aria-hidden="true">
      <svg viewBox="-1 -1 26 26">
        <defs>
          <linearGradient id={id} x1="0" y1="0" x2="1" y2="1"><stop stopColor={colours[0]} /><stop offset="1" stopColor={colours[1]} /></linearGradient>
        </defs>
        <path fill={`url(#${id})`} d="M8.44 3.41Q12.00 -1.60 15.56 3.41Q21.62 2.38 20.59 8.44Q25.60 12.00 20.59 15.56Q21.62 21.62 15.56 20.59Q12.00 25.60 8.44 20.59Q2.38 21.62 3.41 15.56Q-1.60 12.00 3.41 8.44Q2.38 2.38 8.44 3.41Z" />
        <circle cx="12" cy="12" r="7.6" fill="none" stroke="#fff" strokeOpacity=".4" strokeWidth=".6" />
      </svg>
      {children}
    </span>
  );
}

function BadgeMark({ title, icon }: { title: string; icon: string }) {
  const { Icon, colours } = drawn(title);
  return <Star colours={colours}>{Icon ? <Icon size={24} strokeWidth={2.2} /> : <b>{icon}</b>}</Star>;
}

function ToClaim({ claim, title, icon, onClaimed }: { claim: Claim; title: string; icon: string; onClaimed: () => void }) {
  const send = useWorldMutation(async () => {
    try {
      await worldFetch("/api/world/me/badges", { method: "POST", body: { claim } });
      onClaimed();
    } catch (error) {
      toast({ title: (error as Error).message });
    }
  });
  return (
    <li className="badge-open">
      <BadgeMark title={title} icon={icon} />
      <b>{title}</b>
      <Button type="button" size="sm" variant="plain" onClick={() => send.mutate(undefined)} disabled={send.isPending} aria-label={`Claim ${title}`}>{send.isPending ? "Checking" : "Claim"}</Button>
    </li>
  );
}

/** Everything somebody has earned: a tap says what it was for. On your own page, also what you can claim now. */
export function Badges({ badges, canClaim, onClaimed }: { badges: ProfileBadge[]; canClaim: boolean; onClaimed: () => void }) {
  const here = hereBadge();
  const aged = badges.some((b) => isAvalanche(b.title));
  const hereOpen = canClaim && !badges.some((b) => b.title === here.name);
  const ageOpen = canClaim && !aged;
  if (!badges.length && !hereOpen && !ageOpen) return null;
  return (
    <Panel title="Badges">
      <ul className="badges">
        {badges.map((b) => (
          <li key={b.id}>
            <Popover>
              <PopoverTrigger>
                <BadgeMark title={b.title} icon={b.icon} />
                <b>{b.title}</b>
              </PopoverTrigger>
              <PopoverContent className="badge-words">
                <b>{b.title}</b>
                <p>{b.reason || b.desc}</p>
              </PopoverContent>
            </Popover>
          </li>
        ))}
        {hereOpen && <ToClaim claim="here" title={here.name} icon={here.icon} onClaimed={onClaimed} />}
        {ageOpen && <ToClaim claim="avalanche" title="Avalanche wallet age" icon="🔺" onClaimed={onClaimed} />}
      </ul>
      {(ageOpen || aged) && <p className="fine">Wallet age: <a href="https://routescan.io" target="_blank" rel="noopener noreferrer">Powered by Routescan.io APIs</a></p>}
    </Panel>
  );
}
