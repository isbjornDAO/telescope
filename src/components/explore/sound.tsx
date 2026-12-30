"use client";

import { useEffect, useSyncExternalStore } from "react";
import { Volume2, VolumeX } from "lucide-react";
import { onSoundChange, setSound, soundOn } from "@/lib/explore/sound";

const useSound = () => useSyncExternalStore(onSoundChange, soundOn, () => false);

/** Mounted once in the layout. Loads the sound library only for people who turned it on. */
export function SiteSounds() {
  const on = useSound();

  useEffect(() => {
    if (!on) return;
    let play: ((name: "tap" | "navigate") => void) | undefined;
    import("cuelume").then((m) => (play = m.play)).catch(() => {});
    const listen = (e: MouseEvent) => {
      const el = e.target instanceof Element ? e.target.closest("button, a") : null;
      if (el) play?.(el.tagName === "A" ? "navigate" : "tap");
    };
    document.addEventListener("click", listen);
    return () => {
      play = undefined;
      document.removeEventListener("click", listen);
    };
  }, [on]);

  return null;
}

export function SoundToggle() {
  const on = useSound();
  return (
    <button
      type="button"
      aria-pressed={on}
      onClick={() => setSound(!on)}
      className={`retro-btn px-3 min-h-10 text-xs font-bold gap-1.5 ${on ? "retro-btn-blue" : "retro-btn-gray"}`}
    >
      {on ? <Volume2 className="h-4 w-4" /> : <VolumeX className="h-4 w-4" />}
      {on ? "Sound on" : "Sound off"}
    </button>
  );
}
