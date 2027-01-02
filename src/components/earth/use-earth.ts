"use client";

import { useCallback, useEffect, useRef, useState } from "react";
import { pixelsOf, softEarth, type Shot } from "@/components/earth/soft-earth";
import { RAD, sunPoint, turn } from "@/lib/earth";
import { patchFor, sheetOf, TILE, tilesOf } from "@/lib/earth-tiles";

const VERTEX = `attribute vec2 a;varying vec2 v;void main(){v=a;gl_Position=vec4(a,0.,1.);}`;

/** One flat square. Every dot works out which bit of the Earth it is looking at. */
const FRAGMENT = `precision highp float;
varying vec2 v;uniform sampler2D day,night,near;uniform vec2 centre,sun;uniform vec4 patch_;uniform float zoom,ready,px,lamp,sharp;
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
  vec3 c=texture2D(day,t).rgb;
  // The sharp block lies over the sheet, and its edges melt into it.
  vec2 s=vec2(fract(t.x-patch_.x)/patch_.z,(t.y-patch_.y)/patch_.w);
  vec2 inside=min(s,1.-s);
  vec4 fine=texture2D(near,clamp(s,0.,1.));
  c=mix(c,fine.rgb,fine.a*sharp*smoothstep(0.,.03,min(inside.x,inside.y)));
  float lights=max(0.,texture2D(night,t).r-.3)*1.45;
  c=pow(c,vec3(.78))*vec3(1.02,1.06,1.12);
  float up=dot(at(vec2(lat,lon)),at(sun));
  float lit=max(lamp,smoothstep(-.18,.22,up));
  vec3 dark=c*vec3(.20,.28,.50)+vec3(.015,.04,.11)+vec3(1.,.78,.42)*pow(lights,1.4)*1.5;
  vec3 col=mix(dark,c*(.82+.3*max(up,0.)),lit);
  float rim=pow(1.-z,2.6);col=mix(col,halo,rim*.85);
  col=mix(vec3(.16,.33,.58),col,ready);
  float a=1.-smoothstep(1.-px/R,1.,max(r,edge));
  // The haze starts under the last pixels of the edge, or the sky shows between them as a thin dark ring.
  float under=.55*max(0.,1.-(zoom-1.)*3.)*(1.-a);
  gl_FragColor=vec4(col*a+halo*under,a+under);
}`;

/** Nothing when this browser cannot build it. */
function programOf(gl: WebGLRenderingContext): WebGLProgram | null {
  const program = gl.createProgram();
  if (!program) return null;
  for (const [type, source] of [[gl.VERTEX_SHADER, VERTEX], [gl.FRAGMENT_SHADER, FRAGMENT]] as const) {
    const shader = gl.createShader(type);
    if (!shader) return null;
    gl.shaderSource(shader, source);
    gl.compileShader(shader);
    gl.attachShader(program, shader);
  }
  gl.linkProgram(program);
  return gl.getProgramParameter(program, gl.LINK_STATUS) ? program : null;
}

const START: [number, number] = [38, -40];

export interface Aim {
  at: [lat: number, lon: number];
  zoom: number;
  /** A photo lies on top, so nobody can turn it away. */
  still?: boolean;
}
/** What the Earth looks like in one frame, in pixels of its own box: where the ball's middle is, and how far its edge. */
export interface EarthView { centre: [lat: number, lon: number]; zoom: number; middle: number; ball: number }

/** Somebody who asked their phone to save data keeps the softer picture. */
const savesData = () => Boolean((navigator as { connection?: { saveData?: boolean } }).connection?.saveData);

/** Puts a block of tiles together, and calls back as they come in. */
function loadBlock(at: Aim["at"], zoom: number, c: HTMLCanvasElement, done: (sheet: HTMLCanvasElement, place: Shot["patch"]) => void) {
  const dots = Math.min(2, devicePixelRatio);
  // A phone holds a dozen tiles without trouble, a computer a few more.
  const patch = savesData() ? null : patchFor(at, zoom, (c.clientWidth / 2) * 0.84 * dots, c.clientWidth < 480 ? 12 : 20);
  if (!patch) return () => {};
  const sheet = document.createElement("canvas");
  [sheet.width, sheet.height] = [patch.cols * TILE, patch.rows * TILE];
  const pen = sheet.getContext("2d");
  let left = patch.cols * patch.rows;
  let any = false;
  let gone = false;
  const images = tilesOf(patch).map(({ src, x, y }) => {
    const image = new Image();
    const next = () => void (--left === 0 && !gone && any && done(sheet, sheetOf(patch)));
    image.onload = () => {
      any = true;
      pen?.drawImage(image, x * TILE, y * TILE);
      next();
    };
    image.onerror = next;
    image.src = src;
    return image;
  });
  return () => {
    gone = true;
    for (const image of images) if (!image.complete) image.src = "";
  };
}

/**
 * Draws the real Earth, with today's day and night on it, and turns it. `place` runs on every frame to move
 * what sits on top, and says true while it still has some way to go. `lamp`, from 0 to 1, lights the night side.
 * `fine` brings sharper pictures of whatever it zooms in on.
 */
export function useEarth(aim: Aim | null, place: (view: EarthView) => boolean | void, lamp = 0, fine = false) {
  const canvas = useRef<HTMLCanvasElement>(null);
  const view = useRef({ lat: START[0], lon: START[1], zoom: 1, far: 1, aim: null as [number, number] | null, still: false, idleAt: 0 });
  const wake = useRef<() => void>(() => {});
  /** Lays the sharp pictures over the sheet, or takes them away. Set once there is something to draw on. */
  const lay = useRef<(sheet: HTMLCanvasElement | null, place?: Shot["patch"]) => void>(() => {});
  const placer = useRef(place);
  placer.current = place;
  const [failed, setFailed] = useState(false);

  useEffect(() => {
    const v = view.current;
    v.aim = aim?.at ?? null;
    v.far = aim?.zoom ?? 1;
    v.still = Boolean(aim?.still);
    if (!aim) v.idleAt = performance.now() + 1500;
    wake.current();
    const c = canvas.current;
    if (!fine || !c || !aim || aim.zoom <= 1.02) return lay.current(null);
    return loadBlock(aim.at, aim.zoom, c, (sheet, place) => lay.current(sheet, place));
  }, [aim, fine]);

  useEffect(() => {
    const c = canvas.current;
    if (!c) return;
    const calm = matchMedia("(prefers-reduced-motion: reduce)").matches;
    const v = view.current;
    const gl = c.getContext("webgl", { alpha: true, premultipliedAlpha: true, antialias: false });
    const program = gl && programOf(gl);
    // No graphics chip, or one that will not draw this: plain sums do it, without the drift.
    const soft = gl && program ? null : softEarth(c);
    let gone = false;
    let loaded = 0;
    let ready = 0;
    let sharp = 0;
    let sharpTo = 0;
    let patch: Shot["patch"] = [0, 0, 1, 1];
    const at: Record<string, WebGLUniformLocation | null> = {};
    const textures: (WebGLTexture | null)[] = [];
    const fill = (unit: number, image: HTMLImageElement | HTMLCanvasElement) => {
      if (!gl) return;
      gl.activeTexture(gl.TEXTURE0 + unit);
      gl.bindTexture(gl.TEXTURE_2D, textures[unit]);
      gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA, gl.RGBA, gl.UNSIGNED_BYTE, image);
    };
    if (gl && program) {
      gl.useProgram(program);
      gl.bindBuffer(gl.ARRAY_BUFFER, gl.createBuffer());
      gl.bufferData(gl.ARRAY_BUFFER, new Float32Array([-1, -1, 1, -1, -1, 1, 1, 1]), gl.STATIC_DRAW);
      const corner = gl.getAttribLocation(program, "a");
      gl.enableVertexAttribArray(corner);
      gl.vertexAttribPointer(corner, 2, gl.FLOAT, false, 0, 0);
      for (const n of ["day", "night", "near", "centre", "sun", "zoom", "ready", "px", "lamp", "patch_", "sharp"]) at[n] = gl.getUniformLocation(program, n);
      ["day", "night", "near"].forEach((n, unit) => {
        gl.uniform1i(at[n], unit);
        gl.activeTexture(gl.TEXTURE0 + unit);
        gl.bindTexture(gl.TEXTURE_2D, (textures[unit] = gl.createTexture()));
        gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA, 1, 1, 0, gl.RGBA, gl.UNSIGNED_BYTE, new Uint8Array([40, 84, 148, unit === 2 ? 0 : 255]));
        // The sheet wraps at the date line in the shader, so the edges must clamp.
        for (const [key, value] of [
          [gl.TEXTURE_MIN_FILTER, gl.LINEAR],
          [gl.TEXTURE_MAG_FILTER, gl.LINEAR],
          [gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE],
          [gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE],
        ])
          gl.texParameteri(gl.TEXTURE_2D, key, value);
      });
      gl.uniform1f(at.lamp, lamp);
    }
    ["/earth/day.webp", "/earth/night.webp"].forEach((src, unit) => {
      const image = new Image();
      image.onload = () => {
        if (gone) return;
        if (gl && program) fill(unit, image);
        else if (soft && unit === 0) soft.sheets.day = pixelsOf(image, 2048);
        loaded++;
        wake.current();
      };
      image.onerror = () => soft && unit === 0 && setFailed(true);
      image.src = src;
    });
    lay.current = (sheet, place) => {
      sharpTo = sheet ? 1 : 0;
      if (sheet && place) {
        patch = place;
        sharp = 0;
        if (gl && program) fill(2, sheet);
        else if (soft) soft.sheets.near = pixelsOf(sheet);
      }
      wake.current();
    };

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
        // It has arrived. From here it can be turned by hand, and drifts on after a while.
        if (!moving && !v.still) {
          v.aim = null;
          v.idleAt = now + 6000;
          moving = !calm && !soft && v.far === 1;
        }
      } else if (!drag && !calm && !soft && v.far === 1) {
        if (now > v.idleAt) {
          v.lon -= 0.035 * dt;
          v.lat += (START[0] - v.lat) * 0.01 * dt;
        }
        moving = true;
      }
      v.zoom += (v.far - v.zoom) * (calm ? 1 : 1 - Math.pow(v.far > 1 ? 0.95 : 0.9, dt));
      moving ||= Math.abs(v.far - v.zoom) > 0.005;
      if (loaded === 2 && ready < 1) {
        ready = calm ? 1 : Math.min(1, ready + 0.04 * dt);
        moving = true;
      }

      if (sharp !== sharpTo) {
        sharp = calm || soft ? sharpTo : Math.max(0, Math.min(1, sharp + Math.sign(sharpTo - sharp) * 0.06 * dt));
        moving = true;
      }

      const box = c.clientWidth;
      const sun = sunPoint(new Date());
      if (gl && program) {
        const size = Math.round(box * Math.min(2, devicePixelRatio));
        if (c.width !== size) c.width = c.height = size;
        gl.viewport(0, 0, size, size);
        gl.uniform2f(at.centre, v.lat * RAD, v.lon * RAD);
        gl.uniform2f(at.sun, sun[0] * RAD, sun[1] * RAD);
        gl.uniform4f(at.patch_, ...patch);
        gl.uniform1f(at.sharp, sharp);
        gl.uniform1f(at.zoom, v.zoom);
        gl.uniform1f(at.ready, ready);
        gl.uniform1f(at.px, 3 / size);
        gl.drawArrays(gl.TRIANGLE_STRIP, 0, 4);
      } else soft?.paint({ centre: [v.lat, v.lon], sun, zoom: v.zoom, ready, patch, sharp });

      const more = placer.current({ centre: [v.lat, v.lon], zoom: v.zoom, middle: box / 2, ball: (box / 2) * 0.84 });
      if ((moving || more || drag) && onScreen) frame = requestAnimationFrame(draw);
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
      if (v.still) return;
      v.aim = null;
      drag = { x: e.clientX, y: e.clientY, lat: v.lat, lon: v.lon };
      c.setPointerCapture(e.pointerId);
      wake.current();
    };
    const move = (e: PointerEvent) => {
      if (!drag) return;
      const perPixel = 105 / c.clientWidth / v.zoom;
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
      lay.current = () => {};
      soft?.remove();
      cancelAnimationFrame(frame);
      watcher.disconnect();
      sizer.disconnect();
      c.removeEventListener("pointerdown", down);
      c.removeEventListener("pointermove", move);
      c.removeEventListener("pointerup", up);
      c.removeEventListener("pointercancel", up);
    };
  }, [lamp]);

  /** Draws again after something on top changed. */
  const redraw = useCallback(() => wake.current(), []);
  /** Stops the drift for a moment, so what someone points at does not slide away. */
  const hold = useCallback((ms = 2500) => {
    view.current.idleAt = Math.max(view.current.idleAt, performance.now() + ms);
  }, []);
  return { canvas, failed, redraw, hold };
}
