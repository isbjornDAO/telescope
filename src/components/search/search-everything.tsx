"use client";

import { useEffect, useMemo, useRef, useState } from "react";
import { useRouter } from "next/navigation";
import { useQuery } from "@tanstack/react-query";
import { Command } from "cmdk";
import { BookOpen, Building2, CalendarDays, Compass, FileText, Hammer, Hash, MessageCircle, Newspaper, Search, User, type LucideIcon } from "lucide-react";
import { BUILD_TABS, TABS } from "@/components/page-navigation";
import { Tick } from "@/components/tick";
import { Dialog, DialogContent, DialogTitle } from "@/components/ui/dialog";
import { usePublicTeams } from "@/hooks/use-partners";
import { GO_TO, grouped, searchEntries, siteEntries, type Found, type Kind } from "@/lib/search";

const ICONS: Record<Kind, LucideIcon> = {
  Posts: MessageCircle,
  People: User,
  Organisations: Building2,
  Stories: BookOpen,
  News: Newspaper,
  Trips: Compass,
  Projects: Hammer,
  Events: CalendarDays,
  Communities: Hash,
  Pages: FileText,
};
/** A page carries the icon it has in the bar. */
const PAGE_ICONS = new Map([...TABS, ...BUILD_TABS].map((t) => [t.href, t.icon]));

function FoundIcon({ of: { kind, href } }: { of: Found }) {
  if (href === "/community/organisations") return <Tick kind="org" size={20} />;
  const Icon = (kind === "Pages" && PAGE_ICONS.get(href)) || ICONS[kind];
  return <Icon aria-hidden="true" />;
}

interface LiveEvent { id: string; name: string; guildName: string }

function useSettled(value: string, ms = 180) {
  const [settled, setSettled] = useState(value);
  useEffect(() => {
    const t = setTimeout(() => setSettled(value), ms);
    return () => clearTimeout(t);
  }, [value, ms]);
  return settled;
}

/** One box for everything: posts, people, teams, stories, trips, projects, events, communities and pages. */
export function SearchEverything() {
  const [open, setOpen] = useState(false);
  const [q, setQ] = useState("");
  const settled = useSettled(q.trim());
  const router = useRouter();

  useEffect(() => {
    const key = (e: KeyboardEvent) => {
      const el = e.target as HTMLElement | null;
      const typing = el?.isContentEditable || /^(INPUT|TEXTAREA|SELECT)$/.test(el?.tagName ?? "");
      if ((e.key === "k" && (e.metaKey || e.ctrlKey)) || (e.key === "/" && !typing)) {
        e.preventDefault();
        setOpen(true);
      }
    };
    document.addEventListener("keydown", key);
    return () => document.removeEventListener("keydown", key);
  }, []);

  const publicTeams = usePublicTeams();
  const entries = useMemo(() => siteEntries(new Date().toISOString().slice(0, 10), publicTeams), [publicTeams]);
  const here = useMemo(() => searchEntries(entries, q), [entries, q]);
  const live = useQuery<{ found: Found[] }>({
    queryKey: ["search", settled],
    queryFn: async ({ signal }) => {
      const res = await fetch(`/api/search?q=${encodeURIComponent(settled)}`, { signal });
      if (!res.ok) throw new Error("Search did not answer.");
      return res.json();
    },
    enabled: open && settled.length > 1,
    staleTime: 30_000,
    placeholderData: (before) => before,
    retry: 1,
  });
  const events = useQuery<LiveEvent[]>({
    queryKey: ["search", "events"],
    queryFn: async () => {
      const res = await fetch("/api/discord/events");
      return res.ok ? (await res.json()).events ?? [] : [];
    },
    enabled: open,
    staleTime: 300_000,
  });

  const wanted = q.trim().toLowerCase();
  const found: Found[] = !wanted
    ? GO_TO
    : [
        ...here,
        ...(settled.length > 1 ? live.data?.found ?? [] : []),
        ...(events.data ?? [])
          .filter((e) => e.name.toLowerCase().includes(wanted))
          .map((e): Found => ({ kind: "Events", title: e.name, note: e.guildName, href: "/calendar" })),
      ];
  const go = (href: string) => {
    setOpen(false);
    setQ("");
    router.push(href);
  };

  // The list keeps its place when the results under it change, which hid the best matches above it on a phone.
  const list = useRef<HTMLDivElement>(null);
  useEffect(() => {
    list.current?.scrollTo({ top: 0 });
  }, [q]);

  return (
    <>
      <button type="button" className="search-open" onClick={() => setOpen(true)} aria-label="Search everything" title="Search">
        <Search aria-hidden="true" />
      </button>
      <Dialog open={open} onOpenChange={setOpen}>
        <DialogContent className="search-box" aria-describedby={undefined}>
          <DialogTitle className="sr-only">Search everything</DialogTitle>
          <Command shouldFilter={false} loop>
            <label className="search-field">
              <Search aria-hidden="true" />
              <Command.Input value={q} onValueChange={setQ} placeholder="Posts, people, stories, projects" />
            </label>
            <Command.List ref={list}>
              {(wanted ? grouped(found, wanted) : [["Pages", found] as [Kind, Found[]]]).map(([kind, some]) => (
                <Command.Group key={kind} heading={wanted ? kind : "Go to"}>
                  {some.map((f) => (
                    <Command.Item key={kind + f.href + f.title} value={kind + f.href + f.title} onSelect={() => go(f.href)}>
                      <FoundIcon of={f} />
                      <span>
                        <b>{f.title}</b>
                        {f.note && <small>{f.note}</small>}
                      </span>
                    </Command.Item>
                  ))}
                </Command.Group>
              ))}
              {wanted && !found.length && !live.isFetching && (
                <Command.Item value="ask" onSelect={() => go("/community")}>
                  <MessageCircle aria-hidden="true" />
                  <span>
                    <b>Nothing yet for &ldquo;{q.trim()}&rdquo;</b>
                    <small>Ask the community</small>
                  </span>
                </Command.Item>
              )}
              {live.isError && wanted && <p className="search-note">Posts and people did not load. Stories, teams and pages still work.</p>}
            </Command.List>
          </Command>
        </DialogContent>
      </Dialog>
    </>
  );
}
