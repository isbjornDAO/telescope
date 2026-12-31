"use client";

import { useSyncExternalStore, type ReactElement, type ReactNode } from "react";
import Link from "next/link";
import { FollowButton } from "@/components/community/follow-button";
import { OrgLink } from "@/components/organisation/org-link";
import { Star } from "@/components/profile/badges";
import { ICONS, METAL } from "@/components/profile/trophies";
import { RetroPixelAvatar } from "@/components/retro-pixel-avatar";
import { Tick } from "@/components/tick";
import { HoverCard, HoverCardContent, HoverCardTrigger } from "@/components/ui/hover-card";
import { useWorldSession } from "@/hooks/use-world";
import { useFollowers } from "@/lib/follow";
import type { PostView } from "@/lib/forum/types";
import { medalsFrom, ringOf, TROPHIES } from "@/lib/trophies";

type Written = Pick<PostView, "id" | "author" | "seed">;

const MOUSE = "(hover: hover) and (pointer: fine)";
const watch = (tell: () => void) => {
  const mouse = matchMedia(MOUSE);
  mouse.addEventListener("change", tell);
  return () => mouse.removeEventListener("change", tell);
};
const hasMouse = () => matchMedia(MOUSE).matches;

const EMPTY = medalsFrom([]);
const TALK = TROPHIES.findIndex((t) => t.id === "talk");

/** Made-up posts say so in their id. Nobody wrote them, so there is nobody to follow or to visit. */
const isExample = (post: Written) => post.id.startsWith("example-");

/** The ring round a person's picture. An anonymous post has no medals to show, so its ring is pale whoever wrote it. */
export const ringOn = ({ verified, trophies }: Written["author"]) => ringOf(verified, trophies?.medals);

/**
 * Who somebody is, opened by a mouse over their picture or name: trophies and numbers, and a way to follow them.
 * A finger goes straight to the profile, which says the same. An anonymous post opens nothing.
 */
export function PersonCard({ post, children }: { post: Written; children: ReactElement }) {
  const mouse = useSyncExternalStore(watch, hasMouse, () => false);
  const { author } = post;
  if (!mouse || !(author.address || isExample(post))) return children;
  return (
    <HoverCard openDelay={350} closeDelay={150}>
      <HoverCardTrigger asChild>{children}</HoverCardTrigger>
      <HoverCardContent className="person-card">{author.address ? <Known post={post} address={author.address} /> : <Card post={post} action={<small>Example</small>} />}</HoverCardContent>
    </HoverCard>
  );
}

function Known({ post, address }: { post: Written; address: string }) {
  const followers = useFollowers(address);
  const { me } = useWorldSession();
  const mine = me?.address?.toLowerCase() === address.toLowerCase();
  return <Card post={post} followers={followers} action={!mine && <FollowButton id={address} name={post.author.name} small />} />;
}

function Card({ post: { author, seed }, followers, action }: { post: Written; followers?: number; action?: ReactNode }) {
  const { name, address, verified } = author;
  const shelf = author.trophies ?? EMPTY;
  const numbers = ([[shelf.won, "trophy", "trophies"], [shelf.counts[TALK], "conversation", "conversations"], [followers, "follower", "followers"]] as const).filter(([n]) => n);
  return (
    <>
      <div className="person-card-top">
        <span className="ringed" data-ring={ringOn(author)}>
          <RetroPixelAvatar face={Boolean(address)} avatarUrl={author.avatar} seed={seed} size={56} alt="" />
        </span>
        {action}
      </div>
      <p className="said-name">
        {address ? <Link href={`/profile/${address}`}>{name}</Link> : <span>{name}</span>}
        {verified && <Tick kind="person" />}
      </p>
      {verified && (
        <p className="said-facts">
          <OrgLink id={verified.team}>{verified.role ? `${verified.role}, ${verified.name}` : verified.name}</OrgLink>
        </p>
      )}
      <ul className="person-medals" aria-label="Trophies">
        {TROPHIES.map(({ id, name: trophy, one, many }, i) => {
          const [medal, count, Icon] = [shelf.medals[i], shelf.counts[i], ICONS[id]];
          const words = `${trophy}: ${count} ${count === 1 ? one : many}${medal ? `, ${medal}` : ""}`;
          return (
            <li key={id} className={medal ? undefined : "badge-open"} title={words}>
              <Star colours={METAL[medal ?? "none"]}><Icon size={15} strokeWidth={2.4} /></Star>
              <span className="sr-only">{words}</span>
            </li>
          );
        })}
      </ul>
      {numbers.length > 0 && (
        <ul className="person-numbers">
          {numbers.map(([n, one, many]) => (
            <li key={one}>
              <b>{n!.toLocaleString("en-GB")}</b> {n === 1 ? one : many}
            </li>
          ))}
        </ul>
      )}
    </>
  );
}
