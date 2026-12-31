"use client";

import { useEffect, useMemo, useState } from "react";
import { useRouter } from "next/navigation";
import { useQuery } from "@tanstack/react-query";
import { Command } from "cmdk";
import { BookOpen, Building2, CalendarDays, Compass, FileText, Hammer, Hash, MessageCircle, Newspaper, Search, User, type LucideIcon } from "lucide-react";
import { Dialog, DialogContent, DialogTitle } from "@/components/ui/dialog";
import { usePublicTeams } from "@/hooks/use-forum";
import { searchEntries, siteEntries, type Found, type Kind } from "@/lib/search";

const ICONS: Record<Kind, LucideIcon> = {
  Topics: MessageCircle,
  People: User,
  Organisations: Building2,
  Stories: BookOpen,
  News: Newspaper,
  Trips: Compass,
  Projects: Hammer,
  Events: CalendarDays,
  Boards: Hash,
  Pages: FileText,
};
const ORDER = Object.keys(ICONS) as Kind[];

interface LiveEvent { id: string; name: string; guildName: string }

function useSettled(value: string, ms = 180) {
  const [settled, setSettled] = useState(value);
  useEffect(() => {
    const t = setTimeout(() => setSettled(value), ms);
    return () => clearTimeout(t);
  }, [value, ms]);
  return settled;
}

/** One box for everything: topics, people, teams, stories, trips, projects, events, boards and pages. */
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
    ? entries.filter((e) => e.kind === "Pages" && e.title !== "Treasury")
    : [
        ...(settled.length > 1 ? live.data?.found ?? [] : []),
        ...here,
        ...(events.data ?? [])
          .filter((e) => e.name.toLowerCase().includes(wanted))
          .slice(0, 5)
          .map((e): Found => ({ kind: "Events", title: e.name, note: e.guildName, href: "/calendar" })),
      ];
  const go = (href: string) => {
    setOpen(false);
    setQ("");
    router.push(href);
  };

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
              <Command.Input value={q} onValueChange={setQ} placeholder="Topics, people, teams, stories" />
            </label>
            <Command.List>
              {ORDER.map((kind) => {
                const some = found.filter((f) => f.kind === kind).slice(0, wanted ? 6 : 12);
                if (!some.length) return null;
                const Icon = ICONS[kind];
                return (
                  <Command.Group key={kind} heading={wanted ? kind : "Go to"}>
                    {some.map((f) => (
                      <Command.Item key={kind + f.href + f.title} value={kind + f.href + f.title} onSelect={() => go(f.href)}>
                        <Icon aria-hidden="true" />
                        <span>
                          <b>{f.title}</b>
                          <small>{f.note}</small>
                        </span>
                      </Command.Item>
                    ))}
                  </Command.Group>
                );
              })}
              {wanted && !found.length && !live.isFetching && (
                <Command.Item value="ask" onSelect={() => go("/community")}>
                  <MessageCircle aria-hidden="true" />
                  <span>
                    <b>Nothing yet for &ldquo;{q.trim()}&rdquo;</b>
                    <small>Ask the community</small>
                  </span>
                </Command.Item>
              )}
              {live.isError && wanted && <p className="search-note">Topics and people did not load. Stories, teams and pages still work.</p>}
            </Command.List>
          </Command>
        </DialogContent>
      </Dialog>
    </>
  );
}
