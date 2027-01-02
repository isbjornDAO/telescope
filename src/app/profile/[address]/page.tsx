"use client";

import { useEffect, useRef } from "react";
import Link from "next/link";
import { useParams, useRouter } from "next/navigation";
import { keepPreviousData, useQueryClient } from "@tanstack/react-query";
import { useAccount } from "wagmi";
import { Aurora } from "@/components/aurora";
import { FollowButton } from "@/components/community/follow-button";
import { Stream } from "@/components/community/stream";
import { ConnectDiscordButton } from "@/components/connect-discord-button";
import { TeamMark } from "@/components/mark";
import { OrgTick } from "@/components/organisation/confirmed";
import { OrgLink } from "@/components/organisation/org-link";
import { Trophies } from "@/components/profile/trophies";
import { Badges, type ProfileBadge } from "@/components/profile/badges";
import { Comments, useComments } from "@/components/profile/comments";
import { EventRows } from "@/components/profile/events";
import { AddWork, EditLinks, EditProfile, GiveBadge, Verify } from "@/components/profile/forms";
import { CommunityRow, Counts, Panel, Profile, type ProfileTab } from "@/components/profile/layout";
import { Wall } from "@/components/profile/wall";
import { fromOurs, ProjectTile } from "@/components/projects/tile";
import { RetroPixelAvatar } from "@/components/retro-pixel-avatar";
import { SocialLinks } from "@/components/social-links";
import { PhotoCredit, StoryPhoto } from "@/components/stories/story-photo";
import { Tick } from "@/components/tick";
import { Button, buttonVariants } from "@/components/ui/button";
import { ErrorBlock } from "@/components/world/primitives";
import { usePublicTeams, useStream } from "@/hooks/use-forum";
import { useWorldQuery, useWorldSession, WorldApiError, worldFetch } from "@/hooks/use-world";
import { avalancheYear } from "@/lib/badge-claims";
import { useFollowers } from "@/lib/follow";
import type { Verified } from "@/lib/forum/authors";
import type { Belongs } from "@/lib/forum/person";
import type { EventView } from "@/lib/forum/types";
import type { EntryView } from "@/lib/impact";
import { fromLive } from "@/lib/live";
import { shortDate } from "@/lib/organisations";
import type { Socials } from "@/lib/socials";
import { findStory } from "@/lib/stories";
import type { BoardProject } from "@/lib/world/builder-board";
import { ringOf, type Trophy } from "@/lib/trophies";
import { nameInLink } from "./name";

interface Person {
  address: string;
  handle: string | null;
  name: string;
  avatar: string | null;
  bio: string | null;
  verified: Verified | null;
  socials: Socials;
  projects: BoardProject[];
  impact: EntryView[];
  communities: Belongs[];
  events: EventView[];
  level: number;
  tags: string[];
  badges: ProfileBadge[];
  trophies: Trophy[];
  region: { name: string } | null;
  faction: { name: string } | null;
  shipped: { id: string; title: string; description: string | null }[];
  seasonHistory: { id: string; title: string; isVictor: boolean; season: { name: string } }[];
  since: string;
  /** Only on your own page. */
  discordId?: string | null;
}

const FACE = 96;
/** Communities listed on the left. */
const SHOWN = 6;

/** Proves the account is yours, and makes it the first time. Everything on the page then loads again. */
function SignInButton({ children }: { children: string }) {
  const { signIn } = useWorldSession();
  return (
    <>
      <Button type="button" onClick={() => signIn.mutate()} disabled={signIn.isPending}>{signIn.isPending ? "Check your wallet" : children}</Button>
      {signIn.error && <p role="alert">{signIn.error instanceof WorldApiError ? signIn.error.message : "It was not signed. Try again."}</p>}
    </>
  );
}

export default function ProfilePage() {
  const key = decodeURIComponent(String(useParams().address));
  const { me, isSignedIn, isLoading: asking } = useWorldSession();
  const { address: account } = useAccount();
  const same = (a?: string | null) => !!a && a.toLowerCase() === key.toLowerCase();
  const byMe = !!me?.signedIn && (same(me.address) || same(me.handle));
  // Change your name and the one in the address is no longer yours, for the moment before the address follows.
  const owner = useRef<string>();
  if (byMe) owner.current = me?.address;
  const mine = byMe || (!!me?.signedIn && owner.current === me.address) || same(account);
  const own = mine && isSignedIn;
  // Asked once we know whose page it is. Asking twice drew the page, took it away and drew it again.
  const { data: person, isPending, error, refetch } = useWorldQuery<Person>(["profile", key, own], asking ? null : own ? "/api/world/me" : `/api/world/profiles/${encodeURIComponent(key)}`, { placeholderData: keepPreviousData });

  // The same shape as the page that follows, so nothing moves when it comes.
  if (isPending && !error)
    return (
      <div aria-busy="true">
        <Profile
          cover={<Aurora />}
          face={<i className="waiting" />}
          ring={null}
          name={nameInLink(key)}
          line={"\u00a0"}
          links={mine && <Button type="button" variant="quiet" className="invisible" disabled>&nbsp;</Button>}
          foot={<Counts hold of={[]} />}
          side={<i className="waiting" />}
        />
      </div>
    );
  const missing = error instanceof WorldApiError && error.status === 404;
  // Connected, but never signed: there is no account yet, so there is nothing to load. One tap makes it.
  if (missing && mine && !isSignedIn)
    return (
      <Profile
        cover={<Aurora />}
        face={<RetroPixelAvatar face seed={key} size={FACE} alt="" />}
        name={nameInLink(key)}
        line="Your page is ready to set up. It is free."
        actions={<SignInButton>Set up my profile</SignInButton>}
      />
    );
  if (missing) return <div className="nothing"><h1>No such person</h1><Link href="/community" className={buttonVariants()}>See who is here</Link></div>;
  if (error || !person) return <ErrorBlock error={error} />;
  return <PersonPage person={person} mine={mine} own={own} admin={!!me?.isAdmin} refetch={refetch} />;
}

interface Props {
  person: Person;
  /** The page of whoever is looking, */
  mine: boolean;
  /** and they have signed in, so they can change it. */
  own: boolean;
  admin: boolean;
  refetch: () => void;
}

function PersonPage({ person, mine, own, admin, refetch }: Props) {
  const { address, name, bio, verified, projects, shipped, communities, seasonHistory } = person;
  const router = useRouter();
  const qc = useQueryClient();
  const said = { by: address, place: "people" } as const;
  const posts = useStream(said);
  const comments = useComments(address);
  const followers = useFollowers(address);
  const team = findStory(verified?.team ?? "");
  const publicTeams = usePublicTeams();
  const opened = decodeURIComponent(String(useParams().address));
  /** A page opened by name moves with the name. */
  const saved = (handle: string) => {
    if (!handle || /^0x/i.test(opened) || handle === opened.toLowerCase()) {
      refetch();
      // The tab at the top of the browser carries the name too.
      return router.refresh();
    }
    qc.setQueryData<Person>(["world", "profile", handle, true], { ...person, handle, name: handle });
    router.replace(`/profile/${handle}`, { scroll: false });
  };
  // The wallet's own first year on Avalanche, once it is known. Before that, when the account was made.
  const walletYear = avalancheYear(person.badges.map((b) => b.title));
  const since = `Here since ${walletYear ?? shortDate(person.since.slice(0, 7))}`;
  // Nobody presses anything for it: on your own page it is asked once a visit.
  useEffect(() => {
    const key = `wallet-year:${address.toLowerCase()}`;
    if (!own || walletYear || sessionStorage.getItem(key)) return;
    sessionStorage.setItem(key, "asked");
    worldFetch("/api/world/me/badges", { method: "POST", body: { claim: "avalanche" } }).then(() => refetch(), () => undefined);
  }, [own, walletYear, address, refetch]);

  const tabs: ProfileTab[] = [
    (mine || posts.items.length > 0 || posts.isError) && {
      id: "posts",
      label: "Posts",
      body: <Stream {...said} empty={mine && <Invite words="What you post under your name shows here." href="/community">Write a post</Invite>} />,
    },
    (mine || projects.length > 0 || shipped.length > 0) && {
      id: "projects",
      label: "Projects",
      body: (
        <>
          {projects.length > 0 && (
            <div className="tiles">
              {projects.map((p) => (
                <ProjectTile key={p.id} project={fromOurs(p)} onOpen={() => router.push(`/projects?project=${p.id}`)} note={person.impact.some((e) => e.project.id === p.id) ? "In the tournament" : undefined} />
              ))}
            </div>
          )}
          {shipped.length > 0 && (
            <ul className="profile-sheet">
              {shipped.map((p) => <li key={p.id} className="made"><b>{p.title}</b>{p.description && <p>{p.description}</p>}</li>)}
            </ul>
          )}
          {mine && !projects.length && !shipped.length && <Invite words="Show what you are building." href="/projects">Add your project</Invite>}
          {mine && (projects.length > 0 || shipped.length > 0 || own) && (
            <p className="profile-tools">
              {(projects.length > 0 || shipped.length > 0) && <Link href="/projects" className={buttonVariants({ variant: "plain" })}>{projects.length ? "Your projects" : "Add your project"}</Link>}
              {own && <AddWork onSaved={refetch} />}
            </p>
          )}
        </>
      ),
    },
    comments.items.length > 0 && { id: "comments", label: "Comments", body: <Comments address={address} /> },
    person.events.length > 0 && { id: "events", label: "Events", body: <EventRows events={person.events.map((e) => fromLive(e))} /> },
    { id: "notes", label: "Notes", body: <Wall address={address} name={name} mine={mine} /> },
  ].flatMap((t) => t || []);

  return (
    <Profile
      cover={team ? <StoryPhoto story={team} sizes="(min-width: 1296px) 1200px, 100vw" priority /> : <Aurora />}
      face={<RetroPixelAvatar face avatarUrl={person.avatar} seed={address} size={FACE} alt="" />}
      ring={ringOf(verified, person.trophies.map((t) => t.medal)) ?? null}
      name={name}
      mark={verified && <Tick kind="person" size={20} />}
      line={verified ? <>{verified.role ? `${verified.role}, ` : "Works with "}<OrgLink id={verified.team}>{verified.name}</OrgLink></> : bio || since}
      more={verified && bio && <p>{bio}</p>}
      links={<><SocialLinks of={person.socials} name={name} />{own && <EditLinks socials={person.socials} onSaved={refetch} />}</>}
      actions={!mine ? <FollowButton id={address} name={name} /> : own ? <EditProfile profile={person} onSaved={saved} /> : <SignInButton>Sign in to edit</SignInButton>}
      foot={<><Counts hold of={[[followers, "follower", "followers"], [projects.length, "project", "projects"], [person.trophies.find((t) => t.id === "talk")?.count, "conversation", "conversations"], [person.trophies.filter((t) => t.medal).length, "trophy", "trophies"]]} />{team && <PhotoCredit story={team} />}</>}
      tabs={posts.isLoading || comments.isLoading ? undefined : tabs}
      side={
        <>
          {team && publicTeams.includes(team.id) && (
            <Panel title="Works with" wide>
              <Link href={`/organisations/${team.id}`} className="profile-row"><TeamMark team={team} /> {team.by} <OrgTick id={team.id} /></Link>
            </Panel>
          )}
          <Trophies trophies={person.trophies} mine={own} />
          <Badges badges={person.badges} canClaim={own} onClaimed={refetch} />
          {walletYear && <p className="fine">{walletYear} is this wallet&rsquo;s first year on Avalanche. <a href="https://routescan.io" target="_blank" rel="noopener noreferrer">Powered by Routescan.io APIs</a></p>}
          {communities.length > 0 && (
            <Panel title="Categories">
              <ul className="profile-list">
                {communities.slice(0, SHOWN).map((c) => <li key={c.name}><CommunityRow {...c} /></li>)}
              </ul>
            </Panel>
          )}
          {seasonHistory.length > 0 && (
            <Panel title="Tournaments">
              <ul className="profile-list">
                {seasonHistory.map((e) => (
                  <li key={e.id}><Link href={`/entries/${e.id}`}>{e.title}</Link> <small>{e.isVictor ? `Won ${e.season.name}` : e.season.name}</small></li>
                ))}
              </ul>
            </Panel>
          )}
          {own && !person.discordId && <Panel title="Your picture"><ConnectDiscordButton onDone={refetch} /></Panel>}
          {admin && (
            <Panel title="For admins">
              <p className="profile-tools">
                <Verify target={address} verified={verified} onSaved={refetch} />
                <GiveBadge target={address} onSaved={refetch} />
              </p>
            </Panel>
          )}
          <details className="profile-panel">
            <summary>More about {name}</summary>
            <div>
              <p>
                {since}.
                {person.region && ` In ${person.region.name}.`}
                {person.faction && ` Part of ${person.faction.name}.`}
              </p>
              {person.tags.length > 0 && <p>Cares about {person.tags.join(", ")}.</p>}
              <h3>What this page shows</h3>
              <p>Anyone can see the account address, name, bio, trophies, badges, and posts made under this name. Anonymous posts, votes and who vouched for whom are never shown.</p>
              <p className="break-all">{address}</p>
            </div>
          </details>
        </>
      }
    />
  );
}

/** Your own page, before there is anything in a tab. */
const Invite = ({ words, href, children }: { words: string; href: string; children: string }) => (
  <div className="nothing">
    <p>{words}</p>
    <Link href={href} className={buttonVariants()}>{children}</Link>
  </div>
);
