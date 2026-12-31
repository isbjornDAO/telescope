"use client";

import { Hammer, MessagesSquare, Mic, CalendarCheck, PackageCheck, Trophy as Cup, type LucideIcon } from "lucide-react";
import { Star } from "@/components/profile/badges";
import { Panel } from "@/components/profile/layout";
import { Popover, PopoverContent, PopoverTrigger } from "@/components/ui/popover";
import { MEDALS, nextMedal, TROPHIES, type Medal, type Trophy, type TrophyId } from "@/lib/trophies";

export const ICONS: Record<TrophyId, LucideIcon> = { result: Cup, builder: Hammer, published: PackageCheck, talk: MessagesSquare, host: Mic, regular: CalendarCheck };
export const METAL: Record<Medal | "none", [string, string]> = {
  gold: ["#f2bd3a", "#a87400"],
  silver: ["#a9b8c8", "#5f7083"],
  bronze: ["#d6905c", "#874619"],
  none: ["#b9c7d6", "#8a9bad"],
};
const big = (word: string) => word[0].toUpperCase() + word.slice(1);

function OnShelf({ trophy, mine }: { trophy: Trophy; mine: boolean }) {
  const { id, count, medal, share } = trophy;
  const { name, one, many } = TROPHIES.find((t) => t.id === id)!;
  const Icon = ICONS[id];
  const next = nextMedal(trophy);
  return (
    <li className={medal ? undefined : "badge-open"}>
      <Popover>
        <PopoverTrigger>
          <Star colours={METAL[medal ?? "none"]}><Icon size={24} strokeWidth={2.2} /></Star>
          <b>{name}</b>
          <small>{medal ? big(medal) : `${count} of ${next!.at}`}</small>
        </PopoverTrigger>
        <PopoverContent className="badge-words">
          <b>{name}</b>
          <p>{count} {count === 1 ? one : many}.</p>
          {medal && share !== null && <p>{share}% of members have {medal === "gold" ? "gold" : `${medal} or better`}.</p>}
          {mine && next && <p>{big(next.medal)} takes {next.at}.</p>}
        </PopoverContent>
      </Popover>
    </li>
  );
}

/** Best medals first. Your own shelf also shows what you have not won yet, and how far you are. */
export function Trophies({ trophies, mine }: { trophies: Trophy[]; mine: boolean }) {
  const rank = (t: Trophy) => (t.medal ? MEDALS.indexOf(t.medal) : -1);
  const shown = trophies.filter((t) => mine || t.medal).sort((a, b) => rank(b) - rank(a) || (a.share ?? 101) - (b.share ?? 101));
  if (!shown.length) return null;
  const won = [...MEDALS].reverse().map((m) => ({ m, n: trophies.filter((t) => t.medal === m).length })).filter(({ n }) => n);
  return (
    <Panel title="Trophies">
      {won.length > 0 && <ul className="medals">{won.map(({ m, n }) => <li key={m}><i style={{ background: METAL[m][0] }} />{n} {m}</li>)}</ul>}
      <ul className="badges">{shown.map((t) => <OnShelf key={t.id} trophy={t} mine={mine} />)}</ul>
    </Panel>
  );
}
