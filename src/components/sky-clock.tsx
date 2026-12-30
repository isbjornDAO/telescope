"use client";

import { useEffect, useState } from "react";
import { Moon, Sun, Sunrise, Sunset } from "lucide-react";
import { useTheme } from "next-themes";
import { skyAt, themeOf, timeOfDay, type TimeOfDay } from "@/lib/sky-time";

const hourOf = (d: Date) => d.getHours() + d.getMinutes() / 60;

/** Your own time, to the minute. Null until the page is in the browser. */
function useNow(): Date | null {
  const [now, setNow] = useState<Date | null>(null);
  useEffect(() => {
    let timer: ReturnType<typeof setTimeout>;
    const tick = () => {
      clearTimeout(timer);
      setNow(new Date());
      timer = setTimeout(tick, 60_000 - (Date.now() % 60_000));
    };
    tick();
    // Phones pause timers in the background, so look again on return.
    document.addEventListener("visibilitychange", tick);
    return () => {
      clearTimeout(timer);
      document.removeEventListener("visibilitychange", tick);
    };
  }, []);
  return now;
}

/** The visitor's time of day decides the sky and the whole page. There is no switch, on purpose. */
export function SkyClock() {
  const now = useNow();
  const { setTheme } = useTheme();
  useEffect(() => {
    if (!now) return;
    const root = document.documentElement;
    for (const [name, value] of Object.entries(skyAt(hourOf(now)))) root.style.setProperty(name, value);
    const time = timeOfDay(hourOf(now));
    root.dataset.time = time;
    setTheme(themeOf(time));
    // setTheme is a new function on every render of the provider.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [now]);
  return null;
}

const ICONS: Record<TimeOfDay, typeof Sun> = { dawn: Sunrise, day: Sun, dusk: Sunset, night: Moon };

/** The time in the top bar. */
export function TopClock() {
  const now = useNow();
  if (!now) return <span className="top-clock" aria-hidden="true" />;
  const Icon = ICONS[timeOfDay(hourOf(now))];
  return (
    <time className="top-clock" dateTime={now.toISOString()} title="The site follows your time of day">
      <Icon className="h-4 w-4" aria-hidden="true" />
      {now.toLocaleTimeString([], { hour: "numeric", minute: "2-digit" })}
    </time>
  );
}
