"use client";

import { useEffect, useRef, useState } from "react";
import { Pause, Play } from "lucide-react";

/** The softest natural English voice this device has. */
function calmVoice(): SpeechSynthesisVoice | undefined {
  const voices = speechSynthesis.getVoices().filter((v) => v.lang.startsWith("en"));
  const score = (v: SpeechSynthesisVoice) =>
    (/natural|neural|premium|enhanced|siri/i.test(v.name) ? 4 : 0) + (/Sonia|Libby|Serena|Moira|Samantha|Google UK English Female/i.test(v.name) ? 2 : 0) + (/^en-(GB|NZ|IE)/.test(v.lang) ? 1 : 0);
  return voices.sort((a, b) => score(b) - score(a))[0];
}

/** Reads the story slowly, one paragraph at a time, with a breath between them. */
export function ReadAloud({ text }: { text: string[] }) {
  const [able, setAble] = useState(false);
  const [on, setOn] = useState(false);
  const at = useRef(0);
  const run = useRef(0);

  useEffect(() => {
    if (!("speechSynthesis" in window)) return;
    setAble(true);
    speechSynthesis.getVoices();
    return () => {
      run.current++;
      speechSynthesis.cancel();
    };
  }, []);

  const play = () => {
    const mine = ++run.current;
    const next = () => {
      if (mine !== run.current) return;
      if (at.current >= text.length) {
        at.current = 0;
        setOn(false);
        return;
      }
      const say = new SpeechSynthesisUtterance(text[at.current]);
      const voice = calmVoice();
      if (voice) say.voice = voice;
      say.lang = voice?.lang ?? "en-GB";
      say.rate = 0.88;
      say.pitch = 0.95;
      say.onend = () => {
        if (mine !== run.current) return;
        at.current++;
        setTimeout(next, 600);
      };
      say.onerror = () => mine === run.current && setOn(false);
      speechSynthesis.speak(say);
    };
    speechSynthesis.cancel();
    setOn(true);
    next();
  };
  const pause = () => {
    run.current++;
    speechSynthesis.cancel();
    setOn(false);
  };

  if (!able) return null;
  const Icon = on ? Pause : Play;
  return (
    <button type="button" className="follow read-aloud" onClick={on ? pause : play}>
      <Icon className="h-4 w-4" aria-hidden="true" /> {on ? "Pause" : "Listen"}
    </button>
  );
}
