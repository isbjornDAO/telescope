/* eslint-disable @next/next/no-img-element */
"use client";

import { useMemo, useState } from "react";
import { ahead, clockThere, hoursAhead, pictureOf, skyColour, skyWords, sunOver, type Cam } from "@/lib/cams";

const TEN_MINUTES = 600_000;

interface Props {
  cams: Cam[];
  now: number;
  /** The channel on the screen. */
  playing?: string;
  onPick: (cam: Cam) => void;
}

/**
 * The TV guide: every live channel, with the sky over it for the next 24 hours. The sky stands tall where the channel
 * is at its best: after dark for lava, badgers and northern lights, by day for the rest.
 */
export function Guide({ cams, now, playing, onPick }: Props) {
  // The skies move on every ten minutes, not with every tick of the clock.
  const from = Math.floor(now / TEN_MINUTES) * TEN_MINUTES;
  const hours = useMemo(() => hoursAhead(from), [from]);
  return (
    <section className="tv" aria-labelledby="tv">
      <header>
        <h2 id="tv">Live channels</h2>
        <p className="tv-hours" aria-hidden="true">
          <span>Now</span>
          {hours.map((h) => <span key={h.at} style={{ left: `${h.at * 100}%` }}>{h.label}</span>)}
        </p>
      </header>
      <ul>
        {cams.map((cam) => <Row key={cam.id} cam={cam} now={now} from={from} on={playing === cam.id} onPick={onPick} />)}
      </ul>
    </section>
  );
}

function Row({ cam, now, from, on, onPick }: { cam: Cam; now: number; from: number; on: boolean; onPick: (cam: Cam) => void }) {
  const { sky, good } = useMemo(() => ahead(cam, from), [cam, from]);
  const clock = clockThere(cam, now);
  const words = skyWords(cam, now);
  return (
    <li>
      <button type="button" aria-current={on || undefined} aria-label={`${cam.name}, ${cam.place}. ${[clock, words].filter(Boolean).join(", ")} there.`} onClick={() => onPick(cam)}>
        <CamStill cam={cam} now={now} />
        <b>{cam.name}</b>
        {clock && <time>{clock}</time>}
        <span>{cam.place}</span>
        <i className="tv-sky" style={{ backgroundImage: sky }} aria-hidden="true">
          {good.map((g) => (
            <i key={g.at} style={{ left: `${g.at * 100}%`, width: `${g.for * 100}%`, backgroundImage: sky, backgroundSize: `${100 / g.for}% 100%`, backgroundPosition: `${g.for < 1 ? (g.at / (1 - g.for)) * 100 : 0}% 0` }} />
          ))}
        </i>
      </button>
    </li>
  );
}

/** The channel's picture, through Telescope. Without one it is the colour of the sky there now. */
export function CamStill({ cam, now }: { cam: Cam; now: number }) {
  const [failed, setFailed] = useState(false);
  return (
    <span className="still" data-cam={cam.picture ? "picture" : undefined} style={{ background: skyColour(sunOver(cam.lat, cam.lon, now)) }}>
      {!failed && <img src={pictureOf(cam, false, now)} alt="" loading="lazy" onError={() => setFailed(true)} />}
    </span>
  );
}
