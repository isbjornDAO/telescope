"use client";

import { useState, type ReactNode } from "react";
import Link from "next/link";
import { CommunityIcon, shortName } from "@/components/community/communities";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import type { Ring } from "@/lib/trophies";

export interface ProfileTab { id: string; label: string; body: ReactNode }

interface Props {
  /** A picture of the place they work in. */
  cover: ReactNode;
  /** Round for a person, its own mark for an organisation. */
  face: ReactNode;
  /** A person's ring, as beside their posts. Null is a person whose ring is still pale. An organisation leaves it out. */
  ring?: Ring | null;
  name: string;
  /** Beside the name: the tick. */
  mark?: ReactNode;
  /** One line saying who this is. */
  line?: ReactNode;
  /** A little more, in their own words. */
  more?: ReactNode;
  links?: ReactNode;
  actions?: ReactNode;
  /** The counts, and who took the photo above. */
  foot?: ReactNode;
  side?: ReactNode;
  /** Nothing yet means it is still loading. */
  tabs?: ProfileTab[];
}

/** A person and an organisation share this page: who it is on top, what to know on the left, what they do on the right. */
export function Profile({ cover, face, ring, name, mark, line, more, links, actions, foot, side, tabs }: Props) {
  const [picked, pick] = useState<string>();
  const shown = tabs?.find((t) => t.id === picked) ?? tabs?.[0];
  return (
    <article className="profile">
      <header className="profile-top">
        <div className="profile-cover">{cover}</div>
        <div className="profile-who">
          <div className={ring === undefined ? "profile-face" : "profile-face ringed"} data-ring={ring ?? undefined}>{face}</div>
          <div className="profile-words">
            <h1>{name} {mark}</h1>
            {line && <p>{line}</p>}
            {more}
          </div>
          {links && <div className="profile-links">{links}</div>}
          {actions && <div className="profile-acts">{actions}</div>}
          {foot && <div className="profile-foot">{foot}</div>}
        </div>
      </header>
      {(side || shown) && (
        <div className="profile-both">
          <aside className="profile-side" aria-label={`About ${name}`}>{side}</aside>
          {shown ? (
            // Every tab stays in the page, so what you typed or opened in one is still there when you come back.
            <Tabs value={shown.id} onValueChange={pick} className="profile-main">
              <TabsList className="page-tabs h-auto justify-start bg-transparent p-0">
                {tabs!.map((t) => <TabsTrigger key={t.id} value={t.id}>{t.label}</TabsTrigger>)}
              </TabsList>
              {tabs!.map((t) => <TabsContent key={t.id} value={t.id} forceMount className="mt-0">{t.body}</TabsContent>)}
            </Tabs>
          ) : (
            <i className="waiting" />
          )}
        </div>
      )}
    </article>
  );
}

/** One small box on the left. On a phone it is one row of a single box, and `wide` leaves it out there because the top says the same. */
export const Panel = ({ title, wide, children }: { title: string; wide?: boolean; children: ReactNode }) => (
  <section className="profile-panel" data-wide={wide || undefined}>
    <h2>{title}</h2>
    <div>{children}</div>
  </section>
);

export const CommunityRow = ({ name, mod }: { name: string; mod?: boolean }) => (
  <Link href={`/community?board=${name}`} className="profile-row">
    <CommunityIcon name={name} /> {shortName(name)} {mod && <small>Mod</small>}
  </Link>
);

/** Plain numbers under the name. Nothing to count, nothing shown. `hold` keeps the line free for numbers that come a moment later. */
export function Counts({ of: counts, hold }: { of: [n: number | undefined, one: string, many?: string][]; hold?: boolean }) {
  const known = counts.filter(([n]) => n);
  if (!known.length) return hold ? <p className="profile-counts" aria-hidden="true"><b>&nbsp;</b></p> : null;
  return (
    <ul className="profile-counts">
      {known.map(([n, one, many = one]) => <li key={one}><b>{n!.toLocaleString("en-GB")}</b> {n === 1 ? one : many}</li>)}
    </ul>
  );
}
