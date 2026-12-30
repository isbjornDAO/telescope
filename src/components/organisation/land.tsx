"use client";

import { useEffect, useRef, useState } from "react";
import * as THREE from "three";
import { OrbitControls } from "three/examples/jsm/controls/OrbitControls.js";
import { LANDSCAPE_KM, reliefOf } from "@/lib/places";

const SIDE = 4;

const load = (src: string) =>
  new Promise<HTMLImageElement>((resolve, reject) => {
    const img = new Image();
    img.onload = () => resolve(img);
    img.onerror = reject;
    img.src = src;
  });

/** A square block of land, cut out of the Earth. Turns slowly until someone takes hold of it. */
export default function Land({ id, stretch }: { id: string; stretch: number }) {
  const box = useRef<HTMLDivElement>(null);
  const [ready, setReady] = useState(false);

  useEffect(() => {
    const el = box.current!;
    let renderer: THREE.WebGLRenderer;
    try {
      renderer = new THREE.WebGLRenderer({ antialias: true, alpha: true });
    } catch {
      return; // No 3D here: the flat photo behind stays.
    }
    let gone = false;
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
        const n = heights.naturalWidth;
        const canvas = document.createElement("canvas");
        canvas.width = canvas.height = n;
        const ctx = canvas.getContext("2d", { willReadFrequently: true })!;
        ctx.drawImage(heights, 0, 0);
        const px = ctx.getImageData(0, 0, n, n).data;
        const tall = ((reliefOf(id) / 1000) * stretch * SIDE) / LANDSCAPE_KM;
        // The picture has 256 steps of height, so neighbours are averaged to keep slopes smooth.
        const up = (x: number, y: number) => {
          let sum = 0;
          let count = 0;
          for (let j = -1; j <= 1; j++)
            for (let i = -1; i <= 1; i++) {
              const [a, b] = [x + i, y + j];
              if (a < 0 || b < 0 || a >= n || b >= n) continue;
              sum += px[(b * n + a) * 4];
              count++;
            }
          return (sum / count / 255) * tall;
        };
        const top = new THREE.PlaneGeometry(SIDE, SIDE, n - 1, n - 1).rotateX(-Math.PI / 2);
        const p = top.attributes.position;
        for (let i = 0; i < p.count; i++) p.setY(i, up(i % n, Math.floor(i / n)));
        top.computeVertexNormals();
        const map = new THREE.Texture(photo);
        map.colorSpace = THREE.SRGBColorSpace;
        map.anisotropy = renderer.capabilities.getMaxAnisotropy();
        map.needsUpdate = true;
        scene.add(new THREE.Mesh(top, new THREE.MeshStandardMaterial({ map, roughness: 1 })));

        const wall: number[] = [];
        const side = (at: (i: number) => number) => {
          for (let i = 0; i < n - 1; i++) {
            const [a, b] = [at(i), at(i + 1)];
            const [ax, ay, az, bx, by, bz] = [p.getX(a), p.getY(a), p.getZ(a), p.getX(b), p.getY(b), p.getZ(b)];
            wall.push(ax, ay, az, ax, -0.32, az, bx, by, bz, bx, by, bz, ax, -0.32, az, bx, -0.32, bz);
          }
        };
        side((i) => i);
        side((i) => n * (n - 1) + i);
        side((i) => i * n);
        side((i) => i * n + n - 1);
        const edge = new THREE.BufferGeometry();
        edge.setAttribute("position", new THREE.Float32BufferAttribute(wall, 3));
        edge.computeVertexNormals();
        scene.add(new THREE.Mesh(edge, new THREE.MeshStandardMaterial({ color: "#6a5547", side: THREE.DoubleSide, roughness: 1 })));
        turn.target.set(0, tall * 0.25, 0);
        setReady(true);
      })
      .catch(() => {});

    const fit = () => {
      const { width, height } = el.getBoundingClientRect();
      renderer.setSize(width, height);
      camera.aspect = width / height;
      camera.fov = camera.aspect < 1.1 ? 50 : 32;
      camera.updateProjectionMatrix();
    };
    const sized = new ResizeObserver(fit);
    sized.observe(el);
    // Rest when nobody can see it.
    const seen = new IntersectionObserver(([e]) =>
      renderer.setAnimationLoop(e.isIntersecting ? () => (turn.update(), renderer.render(scene, camera)) : null)
    );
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
  }, [id, stretch]);

  return <div ref={box} className="org-land-3d" data-ready={ready || undefined} />;
}
