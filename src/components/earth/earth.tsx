"use client";

import { useEffect, useRef, useState } from "react";
import { project, RAD, sunPoint, turn } from "@/lib/earth";
import { SIGHTINGS, satUrl } from "@/lib/sightings";
import type { Story } from "@/lib/stories";
import { cn } from "@/lib/utils";

const VERTEX = `attribute vec2 a;varying vec2 v;void main(){v=a;gl_Position=vec4(a,0.,1.);}`;

/** One flat square. Every dot works out which bit of the Earth it is looking at. */
const FRAGMENT = `precision highp float;
varying vec2 v;uniform sampler2D day,night;uniform vec2 centre,sun;uniform float zoom,ready,px;
const float R=.84;const float PI=3.14159265;
vec3 at(vec2 g){return vec3(cos(g.x)*sin(g.y),sin(g.x),cos(g.x)*cos(g.y));}
void main(){
  float edge=length(v)/R;
  vec2 p=v/(R*zoom);float r=length(p);
  vec3 halo=vec3(.45,.78,1.);
  if(r>=1.){
    float h=pow(max(0.,1.-(r-1.)*zoom/.19),3.)*.55;
    if(edge>1.&&zoom>1.02)h*=max(0.,1.-(zoom-1.)*3.);
    gl_FragColor=vec4(halo*h,h);return;}
  float z=sqrt(1.-r*r);
  float y=p.y*cos(centre.x)+z*sin(centre.x);
  float w=-p.y*sin(centre.x)+z*cos(centre.x);
  float lat=asin(clamp(y,-1.,1.));float lon=atan(p.x,w)+centre.y;
  vec2 t=vec2(fract(lon/(2.*PI)+.5),.5-lat/PI);
  vec3 c=texture2D(day,t).rgb;float lights=max(0.,texture2D(night,t).r-.3)*1.45;
  c=pow(c,vec3(.78))*vec3(1.02,1.06,1.12);
  float up=dot(at(vec2(lat,lon)),at(sun));
  float lit=smoothstep(-.18,.22,up);
  vec3 dark=c*vec3(.20,.28,.50)+vec3(.015,.04,.11)+vec3(1.,.78,.42)*pow(lights,1.4)*1.5;
  vec3 col=mix(dark,c*(.82+.3*max(up,0.)),lit);
  float rim=pow(1.-z,2.6);col=mix(col,halo,rim*.85);
  col=mix(vec3(.16,.33,.58),col,ready);
  float a=1.-smoothstep(1.-px/R,1.,max(r,edge));
  // The haze starts under the last pixels of the edge, or the sky shows between them as a thin dark ring.
  float under=.55*max(0.,1.-(zoom-1.)*3.)*(1.-a);
  gl_FragColor=vec4(col*a+halo*under,a+under);
}`;

const START: [number, number] = [38, -40];

export interface EarthProps {
  stories: Story[];
  picked: Story | null;
  onPick: (story: Story | null) => void;
  className?: string;
}

/**
 * The real Earth, with today's day and night on it. Turn it, pick a light, and
 * the telescope zooms in to a satellite photo of that story's place.
 */
export function Earth({ stories, picked, onPick, className }: EarthProps) {
  const canvas = useRef<HTMLCanvasElement>(null);
  const pins = useRef<(HTMLButtonElement | null)[]>([]);
  const view = useRef({ lat: START[0], lon: START[1], zoom: 1, aim: null as [number, number] | null, idleAt: 0 });
  const wake = useRef<() => void>(() => {});
  const [failed, setFailed] = useState(false);

  useEffect(() => {
    view.current.aim = picked ? SIGHTINGS[picked.id].point : null;
    if (!picked) view.current.idleAt = performance.now() + 1500;
    wake.current();
  }, [picked]);

  useEffect(() => {
    const c = canvas.current;
    if (!c) return;
    const gl = c.getContext("webgl", { alpha: true, premultipliedAlpha: true, antialias: false });
    if (!gl) {
      setFailed(true);
      return;
    }
    const calm = matchMedia("(prefers-reduced-motion: reduce)").matches;
    const v = view.current;

    const program = gl.createProgram()!;
    for (const [type, source] of [[gl.VERTEX_SHADER, VERTEX], [gl.FRAGMENT_SHADER, FRAGMENT]] as const) {
      const shader = gl.createShader(type)!;
      gl.shaderSource(shader, source);
      gl.compileShader(shader);
      gl.attachShader(program, shader);
    }
    gl.linkProgram(program);
    if (!gl.getProgramParameter(program, gl.LINK_STATUS)) {
      setFailed(true);
      return;
    }
    gl.useProgram(program);
    gl.bindBuffer(gl.ARRAY_BUFFER, gl.createBuffer());
    gl.bufferData(gl.ARRAY_BUFFER, new Float32Array([-1, -1, 1, -1, -1, 1, 1, 1]), gl.STATIC_DRAW);
    const corner = gl.getAttribLocation(program, "a");
    gl.enableVertexAttribArray(corner);
    gl.vertexAttribPointer(corner, 2, gl.FLOAT, false, 0, 0);
    const at = Object.fromEntries(
      ["day", "night", "centre", "sun", "zoom", "ready", "px"].map((n) => [n, gl.getUniformLocation(program, n)])
    );
    gl.uniform1i(at.day, 0);
    gl.uniform1i(at.night, 1);

    let gone = false;
    let loaded = 0;
    let ready = 0;
    ["/earth/day.webp", "/earth/night.webp"].forEach((src, unit) => {
      gl.activeTexture(gl.TEXTURE0 + unit);
      const texture = gl.createTexture();
      gl.bindTexture(gl.TEXTURE_2D, texture);
      gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGB, 1, 1, 0, gl.RGB, gl.UNSIGNED_BYTE, new Uint8Array([40, 84, 148]));
      const image = new Image();
      image.onload = () => {
        if (gone) return;
        gl.activeTexture(gl.TEXTURE0 + unit);
        gl.bindTexture(gl.TEXTURE_2D, texture);
        gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGB, gl.RGB, gl.UNSIGNED_BYTE, image);
        // The sheet wraps at the date line in the shader, so the edges must clamp.
        for (const [key, value] of [
          [gl.TEXTURE_MIN_FILTER, gl.LINEAR],
          [gl.TEXTURE_MAG_FILTER, gl.LINEAR],
          [gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE],
          [gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE],
        ])
          gl.texParameteri(gl.TEXTURE_2D, key, value);
        loaded++;
        wake.current();
      };
      image.src = src;
    });

    let frame = 0;
    let onScreen = true;
    let last = performance.now();
    let drag: { x: number; y: number; lat: number; lon: number } | null = null;

    const draw = (now: number) => {
      frame = 0;
      const dt = Math.min(50, now - last) / 16.7;
      last = now;
      const ease = calm ? 1 : 1 - Math.pow(0.92, dt);
      let moving = false;
      if (v.aim && !drag) {
        const dLat = v.aim[0] - v.lat;
        const dLon = turn(v.lon, v.aim[1]);
        v.lat += dLat * ease;
        v.lon += dLon * ease;
        moving = Math.abs(dLat) + Math.abs(dLon) > 0.05;
      } else if (!drag && !calm && now > v.idleAt) {
        v.lon -= 0.035 * dt;
        v.lat += (START[0] - v.lat) * 0.01 * dt;
        moving = true;
      } else if (!drag && !calm) {
        moving = true;
      }
      const zoom = v.aim ? 3.4 : 1;
      v.zoom += (zoom - v.zoom) * (calm ? 1 : 1 - Math.pow(v.aim ? 0.95 : 0.9, dt));
      moving ||= Math.abs(zoom - v.zoom) > 0.005;
      if (loaded === 2 && ready < 1) {
        ready = calm ? 1 : Math.min(1, ready + 0.04 * dt);
        moving = true;
      }

      const box = c.clientWidth;
      const size = Math.round(box * Math.min(2, devicePixelRatio));
      if (c.width !== size) c.width = c.height = size;
      gl.viewport(0, 0, size, size);
      gl.uniform2f(at.centre, v.lat * RAD, v.lon * RAD);
      const sun = sunPoint(new Date());
      gl.uniform2f(at.sun, sun[0] * RAD, sun[1] * RAD);
      gl.uniform1f(at.zoom, v.zoom);
      gl.uniform1f(at.ready, ready);
      gl.uniform1f(at.px, 3 / size);
      gl.drawArrays(gl.TRIANGLE_STRIP, 0, 4);

      stories.forEach((story, i) => {
        const pin = pins.current[i];
        if (!pin) return;
        const spot = project(SIGHTINGS[story.id].point, [v.lat, v.lon]);
        const shown = spot.z > 0.3 && v.zoom < 1.15;
        const r = (box / 2) * 0.84 * v.zoom;
        pin.style.transform = `translate(-50%,-50%) translate(${box / 2 + spot.x * r}px,${box / 2 - spot.y * r}px)`;
        pin.style.visibility = shown ? "visible" : "hidden";
      });
      if ((moving || drag) && onScreen) frame = requestAnimationFrame(draw);
    };
    wake.current = () => {
      if (frame || !onScreen) return;
      last = performance.now();
      frame = requestAnimationFrame(draw);
    };

    const watcher = new IntersectionObserver(([entry]) => {
      onScreen = entry.isIntersecting;
      wake.current();
    });
    watcher.observe(c);
    const sizer = new ResizeObserver(() => wake.current());
    sizer.observe(c);

    const down = (e: PointerEvent) => {
      if (v.aim) return;
      drag = { x: e.clientX, y: e.clientY, lat: v.lat, lon: v.lon };
      c.setPointerCapture(e.pointerId);
      wake.current();
    };
    const move = (e: PointerEvent) => {
      if (!drag) return;
      const perPixel = 105 / c.clientWidth;
      v.lon = drag.lon - (e.clientX - drag.x) * perPixel;
      v.lat = Math.max(-75, Math.min(85, drag.lat + (e.clientY - drag.y) * perPixel));
    };
    const up = () => {
      drag = null;
      v.idleAt = performance.now() + 5000;
    };
    c.addEventListener("pointerdown", down);
    c.addEventListener("pointermove", move);
    c.addEventListener("pointerup", up);
    c.addEventListener("pointercancel", up);
    wake.current();

    return () => {
      gone = true;
      wake.current = () => {};
      cancelAnimationFrame(frame);
      watcher.disconnect();
      sizer.disconnect();
      c.removeEventListener("pointerdown", down);
      c.removeEventListener("pointermove", move);
      c.removeEventListener("pointerup", up);
      c.removeEventListener("pointercancel", up);
    };
  }, [stories]);

  // Fetch a photo as soon as someone points at its light, so the zoom lands on it.
  const warm = (id: string) => {
    new Image().src = satUrl(id);
  };

  return (
    <div className={cn("earth", picked && "earth-near", className)}>
      <canvas ref={canvas} className="earth-canvas" aria-hidden="true" />
      {failed && <div className="earth-flat" aria-hidden="true" />}
      {/* eslint-disable-next-line @next/next/no-img-element */}
      {picked && <img key={picked.id} src={satUrl(picked.id)} alt={`Satellite photo: ${SIGHTINGS[picked.id].what}`} className="earth-photo" />}
      <div className="earth-lens" aria-hidden="true" />
      {!failed &&
        stories.map((story, i) => (
          <button
            key={story.id}
            ref={(el) => {
              pins.current[i] = el;
            }}
            type="button"
            className="earth-pin"
            style={{ visibility: "hidden" }}
            onPointerEnter={() => warm(story.id)}
            onFocus={() => warm(story.id)}
            onClick={() => onPick(story)}
          >
            <span className="earth-dot" />
            <span className="earth-name">{SIGHTINGS[story.id].what}</span>
          </button>
        ))}
    </div>
  );
}
