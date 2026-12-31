"use client";

import { useEffect, useRef, useState } from "react";
import { X } from "lucide-react";
import Map from "ol/Map";
import View from "ol/View";
import WebGLTile from "ol/layer/WebGLTile";
import GeoTIFF from "ol/source/GeoTIFF";
import { transform } from "ol/proj";
import "ol/ol.css";
import { PhotoCredit } from "@/components/stories/story-photo";
import { sceneUrl } from "@/lib/places";
import { SIGHTINGS } from "@/lib/sightings";
import type { Story } from "@/lib/stories";

/**
 * The whole satellite photo, about 110 km wide, to move around like a map. It is read straight from
 * the free Copernicus archive, one piece at a time, so only the part on screen is downloaded.
 */
export default function CloserLook({ story, onClose }: { story: Story; onClose: () => void }) {
  const box = useRef<HTMLDivElement>(null);
  const dialog = useRef<HTMLDialogElement>(null);
  const [state, setState] = useState<"loading" | "ready" | "failed">("loading");
  const sighting = SIGHTINGS[story.id];

  useEffect(() => {
    dialog.current?.showModal();
    const url = sceneUrl(story.id);
    if (!url || !box.current) return setState("failed");
    const source = new GeoTIFF({ sources: [{ url, nodata: 0 }], transition: 250 });
    const map = new Map({
      target: box.current,
      layers: [new WebGLTile({ source, style: { gamma: 1.35, brightness: 0.03 } })],
    });
    let gone = false;
    let seen = false;
    // As soon as a piece of the photo is there. Waiting for all of them can take for ever.
    source.on("tileloadend", () => {
      seen = true;
      if (!gone) setState("ready");
    });
    source.on("tileloaderror", () => !gone && !seen && setState("failed"));
    source
      .getView()
      .then((v) => {
        if (gone) return;
        const [lat, lon] = sighting.point;
        const projection = v.projection!;
        map.setView(
          new View({
            projection,
            center: transform([lon, lat], "EPSG:4326", projection),
            extent: v.extent,
            resolution: 40,
            minResolution: 2.5,
            maxResolution: 90,
          })
        );
        map.getView().animate({ resolution: 12, duration: matchMedia("(prefers-reduced-motion: reduce)").matches ? 0 : 1600 });
      })
      .catch(() => !gone && setState("failed"));
    return () => {
      gone = true;
      map.setTarget(undefined);
      map.dispose();
    };
  }, [story.id, sighting]);

  return (
    <dialog ref={dialog} className="closer" onClose={onClose} aria-label={`${sighting.what}, up close`}>
      <div ref={box} className="closer-map" />
      {state !== "ready" && (
        <p className="closer-wait" role="status">
          {state === "loading" ? "Focusing the telescope" : "The satellite archive isn’t answering. Try again in a minute."}
        </p>
      )}
      <div className="closer-words">
        <b>{sighting.what}</b>
        <span>Drag to move. Scroll or pinch to zoom.</span>
        <PhotoCredit story={story} />
      </div>
      <button type="button" className="closer-shut" onClick={() => dialog.current?.close()} aria-label="Close">
        <X className="h-6 w-6" />
      </button>
    </dialog>
  );
}
