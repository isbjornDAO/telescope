"use client";

import { useCallback, useEffect, useRef, useState } from "react";
import Link from "next/link";
import { ChevronDown, ChevronUp, LayoutGrid, Maximize, Minimize, PictureInPicture2, Play, Tv, Volume2, VolumeX, X } from "lucide-react";
import { Button } from "@/components/ui/button";
import { EarthToday } from "@/components/tv/earth-today";
import { TvGuide } from "@/components/tv/tv-guide";
import { CHANNELS, beside, channelAt, onAir, stillOf, type Film } from "@/lib/tv";

/** What is on the screen: a channel, one of its films, and the address of that film at the right second. */
interface On { channel: number; film: Film; source: string }

const asked = () => channelAt(new URLSearchParams(location.search).get("channel"));
/** A phone, or somebody saving data, gets the lighter copy. */
const light = () => innerWidth < 768 || !!(navigator as { connection?: { saveData?: boolean } }).connection?.saveData;
const put = (channel: number, film: Film, at: number): On => {
  const small = light() && film.small && (!film.small.endsWith(".webm") || document.createElement("video").canPlayType("video/webm"));
  return { channel, film, source: film.src && `${small ? film.small : film.src}#t=${Math.round((film.from ?? 0) + at)}` };
};
const tuneTo = (channel: number) => {
  const { film, at } = onAir(CHANNELS[channel]);
  return put(channel, film, at);
};
/** Two seconds in, a browser knows whether a film was made without sound. Each says so in its own way. */
const isMute = (video: HTMLVideoElement) => {
  const v = video as { webkitAudioDecodedByteCount?: number; mozHasAudio?: boolean };
  return video.played.length > 0 && video.played.end(0) - video.played.start(0) > 2 && (v.mozHasAudio === false || v.webkitAudioDecodedByteCount === 0);
};

interface Props {
  /** On the TV page, where it is a television. Anywhere else it is a small picture in the corner. */
  home: boolean;
  out: boolean;
  onOut: (out: boolean) => void;
}

/** The television. Press the picture and the TV guide opens on it. */
export function Television({ home, out, onOut }: Props) {
  const set = useRef<HTMLElement>(null);
  const video = useRef<HTMLVideoElement>(null);
  const [on, setOn] = useState<On>(() => tuneTo(asked()));
  const [guide, setGuide] = useState(false);
  const [sound, setSound] = useState(false);
  const [silent, setSilent] = useState(false);
  const [shows, setShows] = useState(false);
  /** The browser wants a press before it plays anything. */
  const [waits, setWaits] = useState(false);
  const [lost, setLost] = useState(false);
  const failed = useRef(0);
  const [full, setFull] = useState(false);
  /** In a window of the browser's own, which stays above every other program. */
  const [floating, setFloating] = useState(false);
  const { channel, film, source } = on;
  const { id, title, films } = CHANNELS[channel];
  const press = useRef<HTMLButtonElement>(null);

  const play = useCallback((next: On) => {
    setShows(false);
    setSilent(false);
    setWaits(false);
    setLost(false);
    setOn(next);
  }, []);
  const tune = useCallback((to: number) => {
    failed.current = 0;
    play(tuneTo(to));
    if (location.pathname === "/tv") window.history.replaceState(null, "", `/tv?channel=${CHANNELS[to].id}`);
  }, [play]);
  const closeGuide = useCallback(() => {
    setGuide(false);
    requestAnimationFrame(() => press.current?.focus({ preventScroll: true }));
  }, []);
  /** When a film ends the next one starts from its beginning. */
  const nextFilm = () => play(put(channel, films[(films.indexOf(film) + 1) % films.length], 0));
  /** One that will not load is passed over, until none of the channel's films will. */
  const skipFilm = () => {
    failed.current += 1;
    if (failed.current < films.length) nextFilm();
    else setLost(true);
  };

  // The same element plays every film, so a picture that was popped out stays out when the channel changes.
  useEffect(() => {
    const v = video.current;
    if (!v || !source) return;
    v.volume = film.loud ? 0.25 : 1;
    v.play().catch((e: Error) => e.name === "NotAllowedError" && setWaits(true));
  }, [source, film]);

  // The Earth is a set of pictures, so it cannot float in a window of its own.
  useEffect(() => {
    if (!film.src && document.pictureInPictureElement) document.exitPictureInPicture().catch(() => {});
  }, [film]);

  // Leaving closes the guide. Coming back puts the picture from the corner on the television again.
  const wasHome = useRef(home);
  useEffect(() => {
    if (wasHome.current === home) return;
    wasHome.current = home;
    if (!home) setGuide(false);
    else if (!document.pictureInPictureElement) onOut(false);
  }, [home, onOut]);

  // Its own window opens and shuts outside the page. Shutting it turns the television off, unless the button in it that
  // brings the picture back was pressed, or the television is on this page anyway.
  const filmed = !!film.src;
  useEffect(() => {
    const v = video.current;
    if (!v) return;
    const left = () => setFloating(true);
    const landed = () => {
      setFloating(false);
      setTimeout(() => {
        if (home || v.paused) onOut(false);
        if (home) v.play().catch(() => {});
      });
    };
    v.addEventListener("enterpictureinpicture", left);
    v.addEventListener("leavepictureinpicture", landed);
    return () => {
      v.removeEventListener("enterpictureinpicture", left);
      v.removeEventListener("leavepictureinpicture", landed);
    };
  }, [home, onOut, filmed]);

  useEffect(() => {
    const look = () => setFull(document.fullscreenElement === set.current);
    document.addEventListener("fullscreenchange", look);
    return () => document.removeEventListener("fullscreenchange", look);
  }, []);

  useEffect(() => {
    if (!home) return;
    const keys = (e: KeyboardEvent) => {
      const at = e.target as HTMLElement;
      if (e.metaKey || e.ctrlKey || e.altKey || at.closest("input, textarea, select, [role=dialog]")) return;
      if (e.key === "Escape" && guide) closeGuide();
      else if (e.key === "g") setGuide((open) => !open);
      else if (e.key === "m") setSound((loud) => !loud);
      else if (!guide && (e.key === "ArrowUp" || e.key === "ArrowDown")) tune(beside(channel, e.key === "ArrowUp" ? 1 : -1));
      else return;
      e.preventDefault();
    };
    addEventListener("keydown", keys);
    return () => removeEventListener("keydown", keys);
  }, [home, guide, channel, tune, closeGuide]);

  const popOut = async () => {
    const v = video.current;
    if (out) {
      if (document.pictureInPictureElement) await document.exitPictureInPicture().catch(() => {});
      return onOut(false);
    }
    onOut(true);
    // Where the browser has no window for it, or it will not open, the picture waits in the corner of the next page.
    if (v && film.src && document.pictureInPictureEnabled) await v.requestPictureInPicture().catch(() => {});
  };
  const fill = () => {
    const v = video.current as (HTMLVideoElement & { webkitEnterFullscreen?: () => void }) | null;
    if (document.fullscreenElement) void document.exitFullscreen();
    else if (set.current?.requestFullscreen) void set.current.requestFullscreen().catch(() => {});
    else v?.webkitEnterFullscreen?.();
  };
  const close = () => {
    if (document.pictureInPictureElement) document.exitPictureInPicture().catch(() => {});
    onOut(false);
  };
  const number = channel + 1;

  return (
    <section className="telly" ref={set} data-place={home ? "home" : "corner"} data-floating={floating || undefined} data-full={full || undefined} aria-label="Television">
      <div className="telly-screen">
        {/* eslint-disable-next-line @next/next/no-img-element */}
        <img className="telly-still" src={stillOf(film)} alt="" />
        {film.src ? (
          <video
            ref={video}
            src={source}
            data-shows={shows || undefined}
            muted={!sound}
            autoPlay
            playsInline
            preload="auto"
            aria-label={`${film.title}, ${film.place}`}
            onPlaying={() => { failed.current = 0; setWaits(false); setShows(true); }}
            onTimeUpdate={(e) => {
              const v = e.currentTarget;
              if (sound) setSilent(isMute(v));
              if (film.to && v.currentTime >= film.to) nextFilm();
            }}
            onEnded={nextFilm}
            onError={skipFilm}
          />
        ) : (
          <EarthToday small={light()} />
        )}
        <span className="telly-snow" key={id} aria-hidden="true" />
        {home && !guide && (
          <>
            <button type="button" className="telly-press" ref={press} aria-label="Open the TV guide" onClick={() => setGuide(true)} />
            <p className="telly-number" key={id} aria-live="polite"><b>{number}</b> {title}</p>
          </>
        )}
        {waits && <button type="button" className="telly-wait" aria-label="Turn the TV on" onClick={() => void video.current?.play().catch(() => {})}><Play aria-hidden="true" /></button>}
        {home && !guide && (lost || out) && <p className="telly-away">{lost ? "No signal here. Try another channel." : floating ? "Playing in its own window" : "It stays on while you look around"}</p>}
        {home && guide && <TvGuide playing={channel} onPick={(to) => { closeGuide(); if (to !== channel) tune(to); }} onClose={closeGuide} />}
        {!home && (
          <div className="telly-corner">
            <Link href={`/tv?channel=${id}`} aria-label="Back to the TV"><Tv aria-hidden="true" /> <span>{title}</span></Link>
            <button type="button" aria-label="Turn it off" onClick={close}><X aria-hidden="true" /></button>
          </div>
        )}
      </div>
      {home && (
        <div className="telly-bar">
          <p>
            <b>{film.title}</b>
            <span>{[film.place, film.when].filter(Boolean).join(", ")}. <a href={film.page} target="_blank" rel="noreferrer">Filmed by {film.by}</a></span>
          </p>
          <div>
            <Button type="button" variant="quiet" aria-expanded={guide} onClick={() => (guide ? closeGuide() : setGuide(true))}><LayoutGrid aria-hidden="true" /> Guide</Button>
            <Button type="button" variant="quiet" className="telly-step" aria-label="Channel down" onClick={() => tune(beside(channel, -1))}><ChevronDown aria-hidden="true" /></Button>
            <Button type="button" variant="quiet" className="telly-step" aria-label="Channel up" onClick={() => tune(beside(channel, 1))}><ChevronUp aria-hidden="true" /></Button>
            <Button type="button" variant="quiet" aria-pressed={sound} disabled={silent || !film.src} aria-label={silent || !film.src ? "This film has no sound" : sound ? "Turn the sound off" : "Turn the sound on"} title={silent || !film.src ? "This film has no sound" : undefined} onClick={() => setSound(!sound)}>
              {sound && !silent && film.src ? <Volume2 aria-hidden="true" /> : <VolumeX aria-hidden="true" />}
            </Button>
            <Button type="button" variant="quiet" aria-pressed={out} aria-label={out ? "Put the picture back" : "Keep watching while I look around"} title={out ? "Put the picture back" : "Keep watching while I look around"} onClick={popOut}><PictureInPicture2 aria-hidden="true" /></Button>
            <Button type="button" variant="quiet" aria-pressed={full} aria-label={full ? "Leave full screen" : "Full screen"} onClick={fill}>{full ? <Minimize aria-hidden="true" /> : <Maximize aria-hidden="true" />}</Button>
          </div>
        </div>
      )}
    </section>
  );
}
