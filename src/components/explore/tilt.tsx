"use client";

import { useEffect, useRef, type ReactNode } from "react";
import "atropos/css";

/** A very slight tilt under a mouse. Touch screens and reduced motion get a still picture. */
export function Tilt({ children }: { children: ReactNode }) {
  const ref = useRef<HTMLSpanElement>(null);

  useEffect(() => {
    const el = ref.current;
    if (!el || !matchMedia("(hover: hover) and (prefers-reduced-motion: no-preference)").matches) return;
    let live = true;
    let stop: (() => void) | undefined;
    import("atropos")
      .then(({ Atropos }) => {
        if (!live) return;
        const tilt = Atropos({ el, rotateXMax: 4, rotateYMax: 4, activeOffset: 8, shadow: false, highlight: false });
        stop = () => tilt.destroy();
      })
      .catch(() => {});
    return () => {
      live = false;
      stop?.();
    };
  }, []);

  return (
    <span ref={ref} className="atropos">
      <span className="atropos-scale">
        <span className="atropos-rotate">
          <span className="atropos-inner">{children}</span>
        </span>
      </span>
    </span>
  );
}
