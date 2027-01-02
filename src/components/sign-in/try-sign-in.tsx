"use client";
/** TEMPORARY, for pictures on a preview only. A made-up person; nothing reaches the server. Removed before merge. */
import { useEffect, useMemo, type ReactNode } from "react";
import { QueryClientProvider, type QueryClient } from "@tanstack/react-query";
import { WagmiProvider, createConfig, useConnect, useDisconnect } from "wagmi";
import { mock } from "wagmi/connectors";
import { SignInContext, type SignIn } from "./context";
import { chains, transports } from "./chains";

const WHO = "0x00000000000000000000000000000000000beEF1" as const;
const config = createConfig({ chains, transports, storage: null, ssr: true, connectors: [mock({ accounts: [WHO.toLowerCase() as `0x${string}`] })] });
const wait = (ms: number) => new Promise((r) => setTimeout(r, ms));
const get = (k: string, or: string) => sessionStorage.getItem(`try-${k}`) ?? or;
const put = (k: string, v: string) => sessionStorage.setItem(`try-${k}`, v);

let stubbed = false;
function stub() {
  if (stubbed) return;
  stubbed = true;
  const real = window.fetch.bind(window);
  window.fetch = async (input, init) => {
    const url = new URL(typeof input === "string" ? input : input instanceof URL ? input.href : input.url, location.href);
    const p = url.pathname;
    const say = async (body: unknown, ms = 350) => (await wait(ms), new Response(JSON.stringify(body), { headers: { "Content-Type": "application/json" } }));
    const handle = get("handle", "member_k7m2xqa");
    const named = !/^member_.{7}$/.test(handle);
    const trophies = ["result", "builder", "published", "talk", "host", "regular"].map((id) => ({ id, count: 0, medal: null, share: null }));
    const person = { address: WHO.toLowerCase(), handle, name: handle, avatar: null, bio: get("bio", "") || null, verified: null, socials: {}, projects: [], impact: [], communities: [], events: [], level: 1, tags: [], badges: [], trophies, region: null, faction: null, shipped: [], seasonHistory: [], since: "2027-01-02", discordId: null };
    if (p === "/api/world/auth/me") return say(get("in", "0") === "1" ? { signedIn: true, address: WHO.toLowerCase(), handle, name: handle, named } : { signedIn: false });
    if (p === "/api/world/auth/nonce") return say({ message: "x".repeat(30) });
    if (p === "/api/world/auth/verify") return put("in", "1"), say({});
    if (p === "/api/world/auth/signout") return put("in", "0"), say({});
    if (p === "/api/world/me" && init?.method === "PATCH") {
      const b = JSON.parse(String(init.body));
      if (b.handle === "taken") return wait(350).then(() => new Response(JSON.stringify({ error: "That name is taken. Choose another." }), { status: 409 }));
      if (b.handle) put("handle", b.handle);
      if (b.bio) put("bio", b.bio);
      return say({ handle: b.handle ?? handle });
    }
    if (p === "/api/world/me") return say(person, 500);
    if (p.startsWith("/api/world/profiles/")) return say(person, 500);
    if (p.startsWith("/api/users/") && p.endsWith("/stats")) return say({ xp: 0, coins: 0, avatar: null, username: null });
    if (p === "/api/forum/follows") return say(url.searchParams.get("of") ? { followers: 3 } : { following: [] }, 900);
    return real(input, init);
  };
}

export default function TrySignIn({ client, children }: { client: QueryClient; children: ReactNode }) {
  stub();
  return (
    <WagmiProvider config={config}>
      <QueryClientProvider client={client}><Bridge>{children}</Bridge></QueryClientProvider>
    </WagmiProvider>
  );
}

function Bridge({ children }: { children: ReactNode }) {
  const { connect, connectors } = useConnect();
  const { disconnectAsync } = useDisconnect();
  useEffect(() => {
    if (sessionStorage.getItem("try") === "in") connect({ connector: connectors[0] });
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);
  const value = useMemo<SignIn>(() => ({
    open: () => connect({ connector: connectors[0] }),
    leave: async () => void (await disconnectAsync()),
    signMessage: async () => (await wait(900), "0x00"),
    pending: false,
    label: null,
  }), [connect, connectors, disconnectAsync]);
  return <SignInContext.Provider value={value}>{children}</SignInContext.Provider>;
}
