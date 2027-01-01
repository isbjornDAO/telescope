"use client";

import { useEffect, useSyncExternalStore } from "react";
import { useQueryClient } from "@tanstack/react-query";
import type { Address, Hash, PublicClient } from "viem";
import { useConfig, type Config } from "wagmi";
import { getPublicClient, getWalletClient } from "wagmi/actions";
import { layOver, MARKET_KEY } from "@/components/shop/use-market";
import { toast } from "@/hooks/use-toast";
import { CHAIN_ID } from "@/lib/market/config";
import type { Done, Payment, Progress, Trader } from "@/lib/market/trade";
import type { MarketView, Price } from "@/lib/market/types";
import { changeOf, endOf, type Deed } from "./terms";

/**
 * Trades while they run. They live here and not in a window, so pressing twice
 * starts one trade, a closed window can be opened again halfway, and a payment
 * that was sent is seen through even when nobody looks or the page is reloaded.
 */

const load = () => import("@/lib/market/trade");

export interface Run {
  me: string;
  /** The window it belongs to. */
  place: string;
  deed: Deed;
  now: Progress;
  /** An earlier payment has to arrive first. */
  queued: boolean;
  /** Set when it ended well. */
  done?: Done;
  /** Set when it did not, in words. Empty when somebody simply said no. */
  why?: string;
  /** The receipt of a payment that did not do its work. */
  tx?: Hash;
  /** The way out is to take everything down. */
  drastic?: boolean;
}

const runs = new Map<number, Run>();
/** What each window shows, and how many are looking. */
const shown = new Map<string, number>();
const eyes = new Map<string, number>();
const ends = new Map<number, Promise<void>>();
const listeners = new Set<() => void>();
let last = 0;

const listen = (tell: () => void) => {
  listeners.add(tell);
  return () => void listeners.delete(tell);
};
const over = (run: Run) => !!run.done || run.why !== undefined;
const keyOf = (me: string | null, place: string) => `${me} ${place}`;
const change = (id: number, to: Partial<Run>) => {
  runs.set(id, { ...runs.get(id)!, ...to });
  listeners.forEach((tell) => tell());
};
const forget = (key: string) => {
  runs.delete(shown.get(key)!);
  shown.delete(key);
  listeners.forEach((tell) => tell());
};

type Work = (tell: (now: Progress) => void, left: () => boolean) => Promise<Done>;

/** What the page does once a trade is over: `landed` when it went through, `refresh` either way. */
interface After { refresh: () => void; landed: (run: Run, done: Done) => void }

/** Runs a trade and keeps its window up to date. When nobody looks any more, how it ended is said in a corner of the page. */
function begin(run: Run, work: Work, { refresh, landed }: After, quiet = false) {
  const id = ++last;
  const key = keyOf(run.me, run.place);
  runs.delete(shown.get(key)!);
  runs.set(id, run);
  shown.set(key, id);
  listeners.forEach((tell) => tell());

  let sent: Hash | undefined;
  const note = ({ payment, at, steps }: Progress) => {
    if (payment?.tx === sent) return;
    if (sent) keep(kept().filter((k) => k.payment.tx !== sent));
    sent = payment?.tx;
    if (payment) keep([...kept().filter((k) => k.payment.tx !== payment.tx), { me: run.me, place: run.place, deed: run.deed, payment, last: at >= steps.length - 1, at: Date.now() }]);
  };
  const looked = () => shown.get(key) === id && !!eyes.get(key);
  const end = (how: Pick<Run, "done" | "why" | "tx" | "drastic">) => {
    note({ steps: [], at: 0, turn: "us" });
    ends.delete(id);
    if (looked() && !quiet) return change(id, how);
    const said = how.done ? endOf(run.deed, how.done.gets) : how.why;
    if (said && !quiet) toast({ title: said, toastType: how.done ? "success" : "info" });
    if (shown.get(key) === id) shown.delete(key);
    runs.delete(id);
    listeners.forEach((tell) => tell());
  };
  ends.set(
    id,
    work((now) => { note(now); change(id, { now, queued: false }); }, () => !looked()).then(
      (done) => {
        end({ done });
        // One step of several, picked up after a reload, changes nothing by itself.
        if (!quiet) landed(run, done);
        refresh();
        // Once it is told the shop knows the rest too: the sale, and what it does to the numbers.
        void done.told?.then(() => {
          refresh();
          setTimeout(refresh, 4_000);
        });
      },
      (error) => {
        const plain = error?.name === "Stop";
        end({ why: plain ? error.message : error?.name === "ChunkLoadError" ? "This did not load. Reload the page and try again." : "Your wallet did not answer. Reload the page and try again.", tx: plain ? error.tx : undefined, drastic: plain && error.drastic === true });
        refresh();
      },
    ),
  );
}

function act(t: Awaited<ReturnType<typeof load>>, trader: Trader, deed: Deed, view: MarketView): Promise<Done> {
  switch (deed.do) {
    case "buy": return t.buy(trader, { seen: deed.seen });
    case "sell": return t.sell(trader, { ids: deed.ids, price: BigInt(deed.price), days: deed.days, view });
    case "offer": return t.offer(trader, { id: deed.id, price: BigInt(deed.price), days: deed.days, view });
    case "yes": return t.sayYes(trader, { seen: deed.seen, id: deed.id, view });
    case "down": return t.takeDown(trader, { id: deed.id, view });
    case "back": return t.takeOfferBack(trader, { seen: deed.seen });
    case "old-down": return t.takeOldDown(trader);
    case "all-down": return t.takeAllDown(trader);
    case "money": return t.moneyBack(trader, { most: deed.most ? BigInt(deed.most) : undefined, view });
  }
}

const reader = (config: Config) => getPublicClient(config, { chainId: CHAIN_ID }) as PublicClient;

export type Trading = ReturnType<typeof useTrade>;

/** The trade of one window, for whoever is connected. */
export function useTrade(place: string, me: string | null) {
  const config = useConfig();
  const queries = useQueryClient();
  const key = keyOf(me, place);
  const run = useSyncExternalStore(listen, () => runs.get(shown.get(key)!), () => undefined);
  const refresh = () => {
    void queries.invalidateQueries({ queryKey: MARKET_KEY });
    void queries.invalidateQueries({ queryKey: ["readContract"] });
  };
  const after: After = {
    refresh,
    landed({ deed, me: who }, done) {
      const was = queries.getQueryData<MarketView>(MARKET_KEY);
      if (was) layOver(changeOf(was, deed, who, done.prices));
    },
  };

  useEffect(() => {
    eyes.set(key, (eyes.get(key) ?? 0) + 1);
    return () => {
      eyes.set(key, eyes.get(key)! - 1);
      const had = runs.get(shown.get(key)!);
      if (had && over(had) && !eyes.get(key)) forget(key);
    };
  }, [key]);
  useEffect(() => { if (me) pickUp(me, config, after); });

  return {
    run,
    /** Starts, unless it already runs. */
    start(deed: Deed, view: MarketView) {
      const now = runs.get(shown.get(key)!);
      if (!me || (now && !over(now))) return;
      const others = Array.from(runs.entries()).filter(([, r]) => r.me === me && !over(r));
      begin({ me, place, deed, now: { steps: [], at: 0, turn: "us" }, queued: others.length > 0 }, async (tell, left) => {
        if (others.some(([, r]) => r.now.turn === "wallet" || r.now.turn === "network")) throw Object.assign(new Error("Your wallet is still asking about something else. Answer that first, or reload this page."), { name: "Stop" });
        await Promise.all(others.map(([id]) => ends.get(id)));
        const [trade, wallet] = await Promise.all([load(), getWalletClient(config, { assertChainId: false })]);
        return act(trade, { wallet, chain: reader(config), me: me as Address, tell, left }, deed, view);
      }, after);
    },
    /** Back to the form while it waits for the wallet. If the wallet still says yes, the payment is seen through and nothing more is asked. */
    leave() {
      shown.delete(key);
      listeners.forEach((tell) => tell());
    },
    /** Done with how it ended. */
    clear: () => forget(key),
  };
}

/* ── Through a reload ── */

const DAY = 86_400_000;
const PAYMENTS = "telescope-shop-payments";
interface Kept { me: string; place: string; deed: Deed; payment: Payment; last: boolean; at: number }

function kept(): Kept[] {
  try {
    const all = JSON.parse(localStorage.getItem(PAYMENTS) ?? "[]");
    return Array.isArray(all) ? all.filter((k) => Date.now() - k.at < DAY) : [];
  } catch {
    return [];
  }
}
function keep(all: Kept[]) {
  try {
    if (all.length) localStorage.setItem(PAYMENTS, JSON.stringify(all));
    else localStorage.removeItem(PAYMENTS);
  } catch {
    // Without a place to write, there is nothing to pick up later. The payment itself does not mind.
  }
}

const picked = new Set<string>();

/** Goes on waiting for what was on its way when the page went. */
function pickUp(me: string, config: Config, after: After) {
  if (picked.has(me)) return;
  picked.add(me);
  for (const { place, deed, payment, last: final } of kept().filter((k) => k.me === me)) {
    begin({ me, place, deed, now: { steps: [], at: 0, turn: "chain", payment }, queued: false }, async (tell) => (await load()).follow({ chain: reader(config), me: me as Address, tell }, payment), after, !final);
  }
}

const WISH = "telescope-shop-wish";
/** What somebody was about to do when the sign-in window opened. */
export interface Wish { place: string; panel?: { do: Deed["do"]; seen?: Price }; typed?: string; days?: number }

/** Written down for this visit, because signing in with Google can load the page again. */
export function wish(what: Wish) {
  try {
    sessionStorage.setItem(WISH, JSON.stringify({ ...what, at: Date.now() }));
  } catch {
    // Then they press once more after signing in.
  }
}
/** Gives it back once, to the window it belongs to, while it is fresh. */
export function takeWish(place: string): Wish | null {
  try {
    const had = JSON.parse(sessionStorage.getItem(WISH) ?? "null");
    if (had?.place !== place) return null;
    sessionStorage.removeItem(WISH);
    return Date.now() - had.at < DAY / 96 ? had : null;
  } catch {
    return null;
  }
}
