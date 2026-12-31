"use client";

import { useId } from "react";
import { Flag, MapPin, Mountain, Sprout, type LucideIcon } from "lucide-react";
import { Button } from "@/components/ui/button";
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

/** The same star as the verified tick, so every badge belongs to one family. */
function BadgeMark({ title, icon }: { title: string; icon: string }) {
  const id = useId();
  const { Icon, colours } = drawn(title);
  return (
    <span className="badge-mark" aria-hidden="true">
      <svg viewBox="-1 -1 26 26">
        <defs>
          <linearGradient id={id} x1="0" y1="0" x2="1" y2="1"><stop stopColor={colours[0]} /><stop offset="1" stopColor={colours[1]} /></linearGradient>
        </defs>
        <path fill={`url(#${id})`} d="M8.44 3.41Q12.00 -1.60 15.56 3.41Q21.62 2.38 20.59 8.44Q25.60 12.00 20.59 15.56Q21.62 21.62 15.56 20.59Q12.00 25.60 8.44 20.59Q2.38 21.62 3.41 15.56Q-1.60 12.00 3.41 8.44Q2.38 2.38 8.44 3.41Z" />
        <circle cx="12" cy="12" r="7.6" fill="none" stroke="#fff" strokeOpacity=".4" strokeWidth=".6" />
      </svg>
      {Icon ? <Icon size={24} strokeWidth={2.2} /> : <b>{icon}</b>}
    </span>
  );
}

function ToClaim({ claim, title, text, icon, onClaimed }: { claim: Claim; title: string; text: string; icon: string; onClaimed: () => void }) {
  const send = useWorldMutation(async () => {
    await worldFetch("/api/world/me/badges", { method: "POST", body: { claim } });
    onClaimed();
  });
  return (
    <li className="badge-open">
      <BadgeMark title={title} icon={icon} />
      <b>{title}</b>
      <span>{text}</span>
      <Button type="button" size="sm" onClick={() => send.mutate(undefined)} disabled={send.isPending}>{send.isPending ? "Checking…" : "Claim"}</Button>
      {send.isError && <span role="alert">{(send.error as Error).message}</span>}
    </li>
  );
}

/** Everything somebody has earned. On your own page, also what you can claim now. */
export function Badges({ badges, canClaim, onClaimed }: { badges: ProfileBadge[]; canClaim: boolean; onClaimed: () => void }) {
  const here = hereBadge();
  const hereOpen = canClaim && !badges.some((b) => b.title === here.name);
  const ageOpen = canClaim && !badges.some((b) => isAvalanche(b.title));
  if (!badges.length && !hereOpen && !ageOpen) return null;
  return (
    <section>
      <h2>Badges</h2>
      <ul className="badges">
        {hereOpen && <ToClaim claim="here" title={here.name} text="Only this month" icon={here.icon} onClaimed={onClaimed} />}
        {ageOpen && <ToClaim claim="avalanche" title="Avalanche wallet age" text="From its first transaction" icon="🔺" onClaimed={onClaimed} />}
        {badges.map((b) => (
          <li key={b.id}>
            <BadgeMark title={b.title} icon={b.icon} />
            <b>{b.title}</b>
            <span>{b.reason || b.desc}</span>
          </li>
        ))}
      </ul>
      {(ageOpen || badges.some((b) => isAvalanche(b.title))) && <p className="fine">Wallet age: <a href="https://routescan.io" target="_blank" rel="noreferrer">Powered by Routescan.io APIs</a></p>}
    </section>
  );
}
