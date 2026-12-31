"use client";

import Link from "next/link";
import { useParams, useRouter } from "next/navigation";
import { useAccount } from "wagmi";
import { Button, buttonVariants } from "@/components/ui/button";
import { Aurora } from "@/components/aurora";
import { ConnectDiscordButton } from "@/components/connect-discord-button";
import { AddWork, EditProfile, GiveBadge, Verify } from "@/components/profile/forms";
import { Wall } from "@/components/profile/wall";
import { fromOurs, ProjectTile } from "@/components/projects/tile";
import { SocialLinks } from "@/components/social-links";
import { RetroPixelAvatar } from "@/components/retro-pixel-avatar";
import { Tick } from "@/components/tick";
import { ErrorBlock } from "@/components/world/primitives";
import { useUserDiscord } from "@/hooks/use-user-discord";
import { useWorldQuery, useWorldSession, WorldApiError } from "@/hooks/use-world";
import { ago } from "@/lib/ago";
import type { Verified } from "@/lib/forum/authors";
import type { EntryView } from "@/lib/impact";
import { shortDate } from "@/lib/organisations";
import type { Socials } from "@/lib/socials";
import type { BoardProject } from "@/lib/world/builder-board";

interface Profile {
  handle: string | null;
  name: string;
  bio: string | null;
  verified?: Verified | null;
  socials?: Socials;
  projects?: BoardProject[];
  impact?: EntryView[];
  level?: number;
  tags?: string[];
  badges?: { id: string; title: string; desc: string; icon: string; reason?: string | null }[];
  region?: { name: string } | null;
  faction?: { name: string } | null;
  shipped: { id: string; title: string; description: string | null }[];
  seasonHistory: { id: string; title: string; isVictor: boolean; season: { name: string } }[];
  since: string;
  address?: string;
}
interface Said { id: string; comment: string; threadId: string; threadSubject: string | null; boardTitle: string; createdAt: string }
interface Stats { level?: number; discordId?: string; username?: string }

const isAddress = (s: string) => /^0x[0-9a-f]{40}$/i.test(s);
const short = (a: string) => `${a.slice(0, 6)}…${a.slice(-4)}`;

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

function NewHere({ address = "" }: { address?: string }) {
  return (
    <div className="person">
      <header className="person-top">
        <Aurora />
        <RetroPixelAvatar face avatarUrl={null} seed={address} size={112} alt="" />
        <div>
          <h1>{short(address)}</h1>
          <p>Your page is ready to set up. It is free.</p>
        </div>
        <div className="person-tools"><SignInButton>Set up my profile</SignInButton></div>
      </header>
    </div>
  );
}

/** Nobody goes by this name, or nobody has signed in with this account. */
function Nobody({ who }: { who: string }) {
  return (
    <div className="nothing">
      <h1>No such person</h1>
      <p className="break-all">{isAddress(who) ? `${short(who)} has no page here.` : `Nobody here is called ${who}.`}</p>
      <Link href="/community" className={buttonVariants()}>See who is here</Link>
    </div>
  );
}

export default function ProfilePage() {
  const key = decodeURIComponent(String(useParams().address));
  const router = useRouter();
  const { me, isSignedIn } = useWorldSession();
  const { address: account } = useAccount();
  const same = (a?: string | null) => !!a && a.toLowerCase() === key.toLowerCase();
  const mine = (!!me?.signedIn && (same(me.address) || same(me.handle))) || same(account);

  const { data: profile, isLoading, error, refetch } = useWorldQuery<Profile>(["profile", key, mine && isSignedIn], mine && isSignedIn ? "/api/world/me" : `/api/world/profiles/${encodeURIComponent(key)}`);
  const address = profile?.address ?? (isAddress(key) ? key : undefined);
  const { data: stats } = useWorldQuery<Stats>(["userStats", address], address ? `/api/users/${address}/stats` : null);
  const { data: said = [] } = useWorldQuery<Said[]>(["userPosts", address], address ? `/api/users/${address}/forum-posts` : null);
  const { data: discord } = useUserDiscord(stats?.discordId ?? "");

  if (isLoading) return <div className="grid gap-5" aria-busy="true"><i className="waiting" /><i className="waiting" /></div>;
  // Connected, but never signed: there is no account yet, so there is nothing to load. One tap makes it.
  if (error instanceof WorldApiError && error.status === 404) return mine && !isSignedIn ? <NewHere address={address} /> : <Nobody who={key} />;
  if (error || !profile) return <ErrorBlock error={error} />;

  const name = profile.handle ?? discord?.global_name ?? discord?.username ?? stats?.username ?? (address ? short(address) : profile.name);
  const level = stats?.level ?? profile.level ?? 1;
  const badges = profile.badges ?? [];
  /** A page opened by name moves with the name. */
  const saved = (handle: string) => (handle && !isAddress(key) && handle !== key.toLowerCase() ? router.replace(`/profile/${handle}`) : refetch());

  return (
    <div className="person">
      <header className="person-top">
        <Aurora />
        <RetroPixelAvatar face avatarUrl={discord?.avatar_url ?? null} seed={address ?? key} size={112} alt="" />
        <div>
          <h1 className="ticked">{name} {profile.verified && <Tick kind="person" size={26} />}</h1>
          {profile.verified && <p>{profile.verified.role && `${profile.verified.role}, `}<Link href={`/organisations/${profile.verified.team}`} className="person-org">{profile.verified.name}</Link></p>}
          <p>
            Level {level}. Here since {shortDate(profile.since.slice(0, 7))}.
            {profile.region && ` In ${profile.region.name}.`}
            {profile.faction && ` Part of ${profile.faction.name}.`}
          </p>
          {profile.bio && <p className="person-bio">{profile.bio}</p>}
          {!!profile.tags?.length && <ul className="person-tags">{profile.tags.map((t) => <li key={t}>{t}</li>)}</ul>}
          <SocialLinks of={profile.socials} name={name} />
        </div>
        {(mine || me?.isAdmin) && (
          <div className="person-tools">
            {mine && !isSignedIn && <SignInButton>Sign in to edit</SignInButton>}
            {mine && isSignedIn && <EditProfile profile={profile} onSaved={saved} />}
            {me?.isAdmin && <Verify target={address || profile.handle || key} verified={profile.verified ?? null} onSaved={refetch} />}
            {me?.isAdmin && <GiveBadge target={profile.handle || address || key} onSaved={refetch} />}
          </div>
        )}
      </header>

      <div className="person-main">
        {address && <Wall address={address} name={name} mine={mine} />}

        <div className="person-side">
          {(!!profile.projects?.length || mine) && (
            <section>
              <h2>Projects</h2>
              {!!profile.projects?.length && (
                <div className="tiles">
                  {profile.projects.map((p) => (
                    <ProjectTile key={p.id} project={fromOurs(p)} onOpen={() => router.push(`/projects?project=${p.id}`)} note={profile.impact?.some((e) => e.project.id === p.id) ? "In the tournament" : undefined} />
                  ))}
                </div>
              )}
              {mine && <Link href="/projects" className={buttonVariants({ variant: "plain" })}>{profile.projects?.length ? "Your projects" : "Add your project"}</Link>}
            </section>
          )}
          <section className="lines">
            <h2>In Community</h2>
            {said.length ? (
              <ul>
                {said.slice(0, 8).map((p) => (
                  <li key={p.id}>
                    <Link href={`/forum/thread/${p.threadId}`}><b>{p.comment.length > 110 ? `${p.comment.slice(0, 110).trim()}…` : p.comment || p.threadSubject || "A picture"}</b></Link>
                    <span>{p.boardTitle}, {ago(p.createdAt)}</span>
                  </li>
                ))}
              </ul>
            ) : (
              <p>{mine ? "Nothing under your name yet." : "Nothing under this name yet."} {mine && <Link href="/community" className={buttonVariants({ variant: "link" })}>Say something</Link>}</p>
            )}
          </section>

          {badges.length > 0 && (
            <section className="lines">
              <h2>Badges</h2>
              <ul>
                {badges.map((b) => (
                  <li key={b.id}><b>{b.icon} {b.title}</b><span>{b.reason || b.desc}</span></li>
                ))}
              </ul>
            </section>
          )}

          {(profile.shipped.length > 0 || (mine && isSignedIn)) && (
            <section className="lines">
              <h2>Made</h2>
              {profile.shipped.length > 0 && (
                <ul>
                  {profile.shipped.map((p) => (
                    <li key={p.id}><b>{p.title}</b>{p.description && <span>{p.description}</span>}</li>
                  ))}
                </ul>
              )}
              {mine && isSignedIn && <AddWork onSaved={refetch} />}
            </section>
          )}

          {profile.seasonHistory.length > 0 && (
            <section className="lines">
              <h2>Tournaments</h2>
              <ul>
                {profile.seasonHistory.map((e) => (
                  <li key={e.id}><Link href={`/entries/${e.id}`}><b>{e.title}</b></Link><span>{e.isVictor ? `Won ${e.season.name}` : e.season.name}</span></li>
                ))}
              </ul>
            </section>
          )}

          {mine && stats && !stats.discordId && <ConnectDiscordButton />}
          <details className="fine profile-facts">
            <summary>What this page shows</summary>
            <p>Anyone can see the account address, name, bio, badges, and posts made under this name. Anonymous posts, votes and who vouched for whom are never shown.</p>
            {address && <p className="break-all">{address}</p>}
          </details>
        </div>
      </div>
    </div>
  );
}
