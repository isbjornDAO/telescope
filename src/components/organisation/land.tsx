"use client";

import { useEffect, useRef, useState } from "react";
import { Pause, Play } from "lucide-react";
import * as THREE from "three";
import { OrbitControls } from "three/examples/jsm/controls/OrbitControls.js";
import { LAND_WASM, landLight, skyBehind, sunTime, sunWords, type Light } from "@/lib/land-light";
import { LANDSCAPE_KM, reliefOf } from "@/lib/places";

const SIDE = 4;
const DAY = 86_400_000;
/** While a day plays, a second here is this long there. Nights go by faster. */
const PACE = { day: 6000, night: 24_000 };

const load = (src: string) =>
  new Promise<HTMLImageElement>((resolve, reject) => {
    const img = new Image();
    img.onload = () => resolve(img);
    img.onerror = reject;
    img.src = src;
  });

/**
 * A square block of land, cut out of the Earth. Turns slowly until someone takes hold of it.
 * The sun over it is the real one, now, and its shadows are worked out in Blood (`blood/land`).
 * If that does not load, the land keeps one fixed light.
 */
export default function Land({ id, stretch, point, label }: { id: string; stretch: number; point: readonly [number, number]; label: string }) {
  const box = useRef<HTMLDivElement>(null);
  const clock = useRef<HTMLElement>(null);
  const [ready, setReady] = useState(false);
  const [lit, setLit] = useState(false);
  const [playing, setPlaying] = useState(false);
  /** How far into the day on show we are, or null while the land shows this moment. */
  const passed = useRef<number | null>(null);
  const [lat, lon] = point;
  const play = () => {
    passed.current = playing ? null : 0;
    setPlaying(!playing);
  };

  useEffect(() => {
    const el = box.current!;
    let renderer: THREE.WebGLRenderer;
    try {
      renderer = new THREE.WebGLRenderer({ antialias: true, alpha: true });
    } catch {
      return; // No 3D here: the flat photo behind stays.
    }
    let gone = false;
    let shine: ((when: number) => void) | null = null;
    let moved = false;
    let last = 0;
    let height = 1;
    renderer.setPixelRatio(Math.min(2, devicePixelRatio));
    el.append(renderer.domElement);
    const scene = new THREE.Scene();
    const camera = new THREE.PerspectiveCamera(32, 1, 0.1, 60);
    camera.position.set(0, 2.9, 6.2);
    const turn = new OrbitControls(camera, renderer.domElement);
    turn.enablePan = false;
    turn.enableZoom = false; // The page keeps its own scroll.
    turn.enableDamping = true;
    turn.maxPolarAngle = 1.42;
    turn.minPolarAngle = 0.5;
    turn.autoRotateSpeed = 0.55;
    turn.autoRotate = !matchMedia("(prefers-reduced-motion: reduce)").matches;
    turn.addEventListener("start", () => (turn.autoRotate = false));
    renderer.domElement.style.touchAction = "pan-y";
    scene.add(new THREE.AmbientLight("#d5e5ff", 1.5));
    const sun = new THREE.DirectionalLight("#ffe7bd", 3);
    sun.position.set(-5, 3.2, 2);
    scene.add(sun);

    Promise.all([load(`/sat/land/${id}.png`), load(`/sat/land/${id}.webp`)])
      .then(([heights, photo]) => {
        if (gone) return;
        const small = heights.naturalWidth;
        const canvas = document.createElement("canvas");
        canvas.width = canvas.height = small;
        const ctx = canvas.getContext("2d", { willReadFrequently: true })!;
        ctx.drawImage(heights, 0, 0);
        const px = ctx.getImageData(0, 0, small, small).data;
        const tall = ((reliefOf(id) / 1000) * stretch * SIDE) / LANDSCAPE_KM;
        // The picture has 256 steps of height, so neighbours are averaged to keep slopes smooth.
        const soft = new Float32Array(small * small);
        for (let y = 0; y < small; y++)
          for (let x = 0; x < small; x++) {
            let sum = 0;
            let count = 0;
            for (let b = Math.max(0, y - 1); b <= Math.min(small - 1, y + 1); b++)
              for (let a = Math.max(0, x - 1); a <= Math.min(small - 1, x + 1); a++) {
                sum += px[(b * small + a) * 4];
                count++;
              }
            soft[y * small + x] = (sum / count / 255) * tall;
          }
        // On a bigger screen, one more point between every two gives shadows finer edges.
        const n = innerWidth < 760 ? small : small * 2 - 1;
        const up = n === small ? soft : Float32Array.from({ length: n * n }, (_, i) => {
          const [x, y] = [(i % n) / 2, Math.floor(i / n) / 2];
          const [a, b, c, d] = [Math.floor(x), Math.ceil(x), Math.floor(y) * small, Math.ceil(y) * small];
          return (soft[c + a] + soft[c + b] + soft[d + a] + soft[d + b]) / 4;
        });
        const top = new THREE.PlaneGeometry(SIDE, SIDE, n - 1, n - 1).rotateX(-Math.PI / 2);
        const p = top.attributes.position;
        for (let i = 0; i < p.count; i++) p.setY(i, up[i]);
        top.computeVertexNormals();
        const map = new THREE.Texture(photo);
        map.colorSpace = THREE.SRGBColorSpace;
        map.anisotropy = renderer.capabilities.getMaxAnisotropy();
        map.needsUpdate = true;
        const ground = new THREE.Mesh<THREE.BufferGeometry, THREE.Material>(top, new THREE.MeshStandardMaterial({ map, roughness: 1 }));
        scene.add(ground);

        const wall: number[] = [];
        /** The point on the rim above each corner of the walls. They take its light. */
        const rim: number[] = [];
        const side = (at: (i: number) => number) => {
          for (let i = 0; i < n - 1; i++) {
            const [a, b] = [at(i), at(i + 1)];
            const [ax, ay, az, bx, by, bz] = [p.getX(a), p.getY(a), p.getZ(a), p.getX(b), p.getY(b), p.getZ(b)];
            wall.push(ax, ay, az, ax, -0.32, az, bx, by, bz, bx, by, bz, ax, -0.32, az, bx, -0.32, bz);
            rim.push(a, a, b, b, a, b);
          }
        };
        side((i) => i);
        side((i) => n * (n - 1) + i);
        side((i) => i * n);
        side((i) => i * n + n - 1);
        const edge = new THREE.BufferGeometry();
        edge.setAttribute("position", new THREE.Float32BufferAttribute(wall, 3));
        edge.computeVertexNormals();
        const walls = new THREE.Mesh<THREE.BufferGeometry, THREE.Material>(edge, new THREE.MeshStandardMaterial({ color: "#6a5547", side: THREE.DoubleSide, roughness: 1 }));
        scene.add(walls);

        const light = (at: (when: number) => Light) => {
          const topLight = new THREE.Float32BufferAttribute(new Float32Array(n * n * 3), 3).setUsage(THREE.DynamicDrawUsage);
          const edgeLight = new THREE.Float32BufferAttribute(new Float32Array(rim.length * 3), 3).setUsage(THREE.DynamicDrawUsage);
          top.setAttribute("color", topLight);
          edge.setAttribute("color", edgeLight);
          ground.material.dispose();
          walls.material.dispose();
          ground.material = new THREE.MeshBasicMaterial({ map, vertexColors: true });
          walls.material = new THREE.MeshBasicMaterial({ color: "#6a5547", vertexColors: true, side: THREE.DoubleSide });
          shine = (when) => {
            const { rgb, sunHeight } = at(when);
            topLight.array.set(rgb);
            rim.forEach((point, i) => {
              for (let c = 0; c < 3; c++) edgeLight.array[i * 3 + c] = rgb[point * 3 + c] * 0.8;
            });
            topLight.needsUpdate = edgeLight.needsUpdate = true;
            height = sunHeight;
            el.closest<HTMLElement>(".profile-cover")?.style.setProperty("background", skyBehind(sunHeight));
            if (clock.current) clock.current.textContent = `${sunTime(when, lon)}, ${sunWords(sunHeight)}`;
          };
          shine(Date.now());
          setLit(true);
        };
        fetch(LAND_WASM)
          .then((r) => (r.ok ? r.arrayBuffer() : Promise.reject(new Error(`${r.status}`))))
          .then((wasm) => landLight(wasm, up, n, SIDE / (n - 1), [lat, lon]))
          .then((at) => !gone && light(at))
          .catch(() => {});
        rest = tall * 0.25;
        fit();
        setReady(true);
      })
      .catch(() => {});

    let rest = 0;
    const fit = () => {
      const { width, height } = el.getBoundingClientRect();
      renderer.setSize(width, height);
      camera.aspect = width / height;
      // Narrow frames open the view until the whole land fits across, whatever the phone.
      const open = Math.max(0.287, 0.485 / camera.aspect);
      camera.fov = (Math.atan(open) * 360) / Math.PI;
      camera.updateProjectionMatrix();
      // Aim a little low, so the line about the sun has room under the land.
      turn.target.set(0, rest - (0.2 + Math.min(0.24, (open - 0.287) * 1.25)), 0);
    };
    const sized = new ResizeObserver(fit);
    sized.observe(el);
    // Rest when nobody can see it.
    const draw = (now: number) => {
      const since = Math.min(100, now - last);
      last = now;
      if (shine && passed.current !== null) {
        passed.current += since * (height < -0.14 ? PACE.night : PACE.day);
        moved = true;
        if (passed.current < DAY) shine(Date.now() + passed.current);
        else {
          passed.current = null;
          setPlaying(false);
        }
      } else if (shine && moved) {
        // The day is over: back to this moment.
        moved = false;
        shine(Date.now());
      }
      turn.update();
      renderer.render(scene, camera);
    };
    const seen = new IntersectionObserver(([e]) => renderer.setAnimationLoop(e.isIntersecting ? draw : null));
    seen.observe(el);

    return () => {
      gone = true;
      sized.disconnect();
      seen.disconnect();
      renderer.setAnimationLoop(null);
      turn.dispose();
      scene.traverse((o) => {
        if (!(o instanceof THREE.Mesh)) return;
        o.geometry.dispose();
        o.material.map?.dispose();
        o.material.dispose();
      });
      renderer.dispose();
      renderer.domElement.remove();
    };
  }, [id, stretch, lat, lon]);

  return (
    <>
      <div ref={box} className="org-land-3d" role="img" aria-label={label} data-ready={ready || undefined} />
      <p className="land-sun" hidden={!lit}>
        <button type="button" onClick={play}>
          {playing ? <Pause aria-hidden /> : <Play aria-hidden />}
          {playing ? "Back to now" : "Watch a day"}
        </button>
        <span>By the sun there: <b ref={clock} /></span>
      </p>
    </>
  );
}
