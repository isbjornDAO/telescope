import { RAD } from "@/lib/earth";

/** What a painter needs to know for one picture. Angles are degrees. */
export interface Shot {
  centre: [lat: number, lon: number];
  sun: [lat: number, lon: number];
  zoom: number;
  ready: number;
  /** Where the sharp block lies on the sheet, and how far it has come up. */
  patch: [number, number, number, number];
  sharp: number;
}
interface Sheet { data: Uint8ClampedArray; w: number; h: number }

/** Big enough to read a coast, small enough to draw without a graphics chip. */
const SIZE = 560;
const R = 0.84;
const TINT = [1.02, 1.06, 1.12];
const HALO = [0.45, 0.78, 1];

/** The pixels of a picture, no wider than `most`. */
export function pixelsOf(image: HTMLImageElement | HTMLCanvasElement, most = 4096): Sheet {
  const scale = Math.min(1, most / image.width);
  const c = document.createElement("canvas");
  [c.width, c.height] = [Math.round(image.width * scale), Math.round(image.height * scale)];
  const pen = c.getContext("2d", { willReadFrequently: true })!;
  pen.drawImage(image, 0, 0, c.width, c.height);
  return { data: pen.getImageData(0, 0, c.width, c.height).data, w: c.width, h: c.height };
}

/** The same Earth for a browser without WebGL: plain sums, dot by dot, the way the shader does it. */
export function softEarth(under: HTMLCanvasElement) {
  const c = document.createElement("canvas");
  c.className = "earth-soft";
  c.setAttribute("aria-hidden", "true");
  c.width = c.height = SIZE;
  under.before(c);
  const pen = c.getContext("2d")!;
  const picture = pen.createImageData(SIZE, SIZE);
  const out = picture.data;
  const sheets: { day?: Sheet; near?: Sheet } = {};

  const paint = ({ centre, sun, zoom, ready, patch, sharp }: Shot) => {
    const { day, near } = sheets;
    const [cosLat, sinLat] = [Math.cos(centre[0] * RAD), Math.sin(centre[0] * RAD)];
    const sunAt = [Math.cos(sun[0] * RAD) * Math.sin(sun[1] * RAD), Math.sin(sun[0] * RAD), Math.cos(sun[0] * RAD) * Math.cos(sun[1] * RAD)];
    for (let j = 0, o = 0; j < SIZE; j++) {
      const vy = 1 - ((j + 0.5) * 2) / SIZE;
      for (let i = 0; i < SIZE; i++, o += 4) {
        const vx = ((i + 0.5) * 2) / SIZE - 1;
        const edge = Math.hypot(vx, vy) / R;
        const [px, py] = [vx / (R * zoom), vy / (R * zoom)];
        const r2 = px * px + py * py;
        if (edge > 1 || r2 >= 1 || !day) {
          out[o + 3] = 0;
          continue;
        }
        const z = Math.sqrt(1 - r2);
        const y = py * cosLat + z * sinLat;
        const w = z * cosLat - py * sinLat;
        const lat = Math.asin(Math.max(-1, Math.min(1, y)));
        const lon = Math.atan2(px, w) + centre[1] * RAD;
        const turns = lon / (2 * Math.PI) + 0.5;
        const [u, v] = [turns - Math.floor(turns), 0.5 - lat / Math.PI];
        let from = day;
        let at = (Math.min(day.h - 1, Math.floor(v * day.h)) * day.w + Math.min(day.w - 1, Math.floor(u * day.w))) * 4;
        if (near && sharp > 0.5) {
          const across = u - patch[0];
          const [s, t] = [(across - Math.floor(across)) / patch[2], (v - patch[1]) / patch[3]];
          if (s < 1 && t >= 0 && t < 1) {
            const spot = (Math.floor(t * near.h) * near.w + Math.floor(s * near.w)) * 4;
            if (near.data[spot + 3]) [from, at] = [near, spot];
          }
        }
        const up = Math.cos(lat) * Math.sin(lon) * sunAt[0] + Math.sin(lat) * sunAt[1] + Math.cos(lat) * Math.cos(lon) * sunAt[2];
        const light = 0.82 + 0.3 * Math.max(up, 0);
        const rim = (1 - z) ** 2.6 * 0.85;
        for (let k = 0; k < 3; k++) {
          const colour = Math.pow(from.data[at + k] / 255, 0.78) * TINT[k] * light;
          out[o + k] = 255 * (colour * (1 - rim) + HALO[k] * rim);
        }
        out[o + 3] = 255 * ready * Math.min(1, ((1 - edge) * SIZE * R) / 3);
      }
    }
    pen.putImageData(picture, 0, 0);
  };
  return { sheets, paint, remove: () => c.remove() };
}
