"use client";

/* eslint-disable @next/next/no-img-element */
import { useEffect, useState } from "react";
import { Link } from "next-view-transitions";
import { Play } from "lucide-react";
import { Vitals } from "@/components/community/pulse";
import { SideCalendar } from "@/components/community/side-calendar";
import { Mark } from "@/components/mark";
import { lookOf } from "@/components/projects/topics";
import { StoriesNews } from "@/components/stories/stories-news";
import { OPEN_PROJECTS } from "@/lib/open-projects";
import { WITH_SERIES, seriesOf } from "@/lib/places";
import { SIGHTINGS, sightingDate } from "@/lib/sightings";
import { CHANNELS, onAir, stillOf, type OnAir } from "@/lib/tv";

const DAY = 86_400_000;
const today = () => Math.floor(Date.now() / DAY);

interface Props { /** The topic on screen, as its category. */ board?: string; /** Only news from these. */ teams?: string[]; busy?: boolean }

/** Beside the stories: a place seen from space, what is on, what is measured now, and a way to help. */
export function StoriesSide({ board, teams, busy }: Props) {
  return (
    <div className="stories-side">
      <FromSpace />
      <SideCalendar />
      <OnTv />
      <section className="pulse">
        <h2>The planet today</h2>
        <Vitals />
      </section>
      <StoriesNews board={board} teams={teams} busy={busy} />
      <JoinIn board={board} />
    </div>
  );
}

/** One place through the years. Pull the slider. Another place tomorrow. */
function FromSpace() {
  const id = WITH_SERIES[today() % WITH_SERIES.length];
  const frames = seriesOf(id);
  const last = frames.length - 1;
  // Opens halfway, where the change shows: the first day can be nothing but ice and the last nothing but sea.
  const first = Math.floor(last / 2);
  const [at, setAt] = useState(first);
  // The other days are only asked for once somebody reaches for the slider.
  const [all, setAll] = useState(false);
  const sighting = SIGHTINGS[id];
  const date = sightingDate({ ...sighting, date: frames[at].date });
  return (
    <section className="from-space">
      <h2>Seen from space</h2>
      <div className="from-space-photo">
        {frames.map((f, i) => (all || i === first) && <img key={f.date} src={f.url} alt="" draggable={false} data-on={i === at || undefined} />)}
        <b>{date}</b>
      </div>
      <input
        type="range"
        min={0}
        max={last}
        value={at}
        aria-label={`${sighting.what} over time`}
        aria-valuetext={date}
        onPointerEnter={() => setAll(true)}
        onFocus={() => setAll(true)}
        onChange={(e) => {
          setAll(true);
          setAt(Number(e.target.value));
        }}
      />
      <Link href={`/stories/${id}`}><b>{sighting.what}</b></Link>
      <small>Contains modified Copernicus Sentinel data.</small>
    </section>
  );
}

/** What is on Telescope TV now. The clock decides, so it is filled in on the visitor's side. */
function OnTv() {
  const [on, setOn] = useState<OnAir & { channel: (typeof CHANNELS)[number] }>();
  useEffect(() => {
    const filmed = CHANNELS.filter((c) => c.films[0].src);
    const channel = filmed[today() % filmed.length];
    const look = () => setOn({ channel, ...onAir(channel) });
    look();
    const timer = setInterval(look, 30_000);
    return () => clearInterval(timer);
  }, []);
  return (
    <section>
      <h2>On TV now</h2>
      <Link href={on ? `/tv?channel=${on.channel.id}` : "/tv"} className="on-tv">
        {on && <img src={stillOf(on.film)} alt="" />}
        <Play aria-hidden="true" />
        {on && <span><b>{on.film.title}</b><small>{on.film.place}. {on.film.by}</small></span>}
      </Link>
    </section>
  );
}

const FEW = 3;

/** Open projects that say how to join in. Others every day. */
function JoinIn({ board }: { board?: string }) {
  const open = OPEN_PROJECTS.filter((p) => p.help && (!board || p.topic === board));
  const from = today() * FEW;
  const some = Array.from({ length: Math.min(FEW, open.length) }, (_, i) => open[(from + i) % open.length]);
  if (!some.length) return null;
  return (
    <section>
      <h2>They could use your help</h2>
      <ul className="side-people">
        {some.map((p) => (
          <li key={p.id}>
            <Link href={`/projects?project=${p.id}`}>
              <Mark title={p.title} tone={lookOf(p.topic).tone} owner={p.owner} logo={p.logo} />
              <span><b>{p.title}</b><small>{p.line}</small></span>
            </Link>
          </li>
        ))}
      </ul>
    </section>
  );
}
