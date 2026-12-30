/** Small button sounds. Off until someone turns them on; the choice stays in this browser. */
const KEY = "telescope-sound";
const CHANGED = "telescope-sound-changed";

export function soundOn(): boolean {
  try {
    return localStorage.getItem(KEY) === "on";
  } catch {
    return false;
  }
}

export function setSound(on: boolean) {
  try {
    localStorage.setItem(KEY, on ? "on" : "off");
  } catch {
    // Storage can be blocked. The switch then does nothing, and the site still works.
  }
  window.dispatchEvent(new Event(CHANGED));
}

export function onSoundChange(listener: () => void) {
  window.addEventListener(CHANGED, listener);
  window.addEventListener("storage", listener);
  return () => {
    window.removeEventListener(CHANGED, listener);
    window.removeEventListener("storage", listener);
  };
}
