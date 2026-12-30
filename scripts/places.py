"""More about a story's place. Same free Copernicus data as satellite.py.

    python3 scripts/places.py scenes                 # which full photo each story's picture came from
    python3 scripts/places.py land                   # heights for the 3D landscape on organisation pages
    python3 scripts/places.py series ember 27.49 71.96 --km 24 --when 2018-01 2019-01 2020-01

scenes and land read src/lib/sightings.ts. All three save to src/lib/places.json; pictures go to public/sat/.
"""
import argparse, json, re
from concurrent.futures import ThreadPoolExecutor
from pathlib import Path

import mgrs, numpy as np, rasterio
from PIL import Image
from rasterio.enums import Resampling
from rasterio.vrt import WarpedVRT
from rasterio.transform import from_bounds
from rasterio.warp import transform, transform_bounds
from rasterio.windows import Window

import satellite as sat

ROOT = Path(__file__).resolve().parent.parent
FILE = ROOT / "src" / "lib" / "places.json"
DEM = "https://copernicus-dem-30m.s3.amazonaws.com/"


def save(key, id, value):
    data = json.loads(FILE.read_text()) if FILE.exists() else {}
    data.setdefault(key, {})[id] = value
    FILE.write_text(json.dumps(data, indent=1, ensure_ascii=False) + "\n")


def sightings():
    text = (ROOT / "src/lib/sightings.ts").read_text()
    return [(i, d, float(a), float(b)) for i, d, a, b in re.findall(r"(\w+): \{ what: .*?date: \"([\d-]+)\", point: \[([-\d.]+), ([-\d.]+)\]", text)]


def square(lat, lon):
    return mgrs.MGRS().toMGRS(lat, lon, MGRSPrecision=0)


def scene_for(row):
    id, date, lat, lon = row
    year, month, _ = date.split("-")
    names = [s for s in sat.scenes(square(lat, lon), int(year), int(month)) if date.replace("-", "") in s]
    return id, names[0] if names else None


def land(row, km=32, n=128, size=1024, scene=None, others=None):
    """A square of the photo and the heights under it, cut to the same edges."""
    id, _, lat, lon = row
    scene = scene or json.loads(FILE.read_text())["scenes"][id]
    with rasterio.open(f"{sat.BUCKET}{scene}TCI.tif") as photo:
        x, y = transform("EPSG:4326", photo.crs, [lon], [lat])
        row_, col = photo.index(x[0], y[0])
        side = km * 100
        left = min(max(0, col - side // 2), photo.width - side)
        top = min(max(0, row_ - side // 2), photo.height - side)
        window = Window(left, top, side, side)
        pixels = np.moveaxis(photo.read(window=window, out_shape=(3, size, size)), 0, 2)
        edges, crs = photo.window_bounds(window), photo.crs
    if (pixels.sum(2) == 0).mean() > 0.02:  # The satellite missed part of this square: take the next clear day.
        if others is None:
            year = int(_[:4])
            others = [s for _, s, _ in sorted(map(sat.cloud, [s for m in (6, 7, 8) for s in sat.scenes(square(lat, lon), year, m)]))]
        return land(row, km, n, size, others[0], others[1:])
    west, south, east, north = transform_bounds(crs, "EPSG:4326", *edges)
    grid = np.zeros((n, n), "float32")
    for a in range(int(np.floor(south)), int(np.floor(north)) + 1):
        for b in range(int(np.floor(west)), int(np.floor(east)) + 1):
            name = f"Copernicus_DSM_COG_10_{'N' if a >= 0 else 'S'}{abs(a):02d}_00_{'E' if b >= 0 else 'W'}{abs(b):03d}_00_DEM"
            try:
                with rasterio.open(f"{DEM}{name}/{name}.tif") as src, WarpedVRT(src, crs=crs, transform=from_bounds(*edges, n, n), width=n, height=n, resampling=Resampling.average) as v:
                    part = v.read(1)
                    grid = np.where((part != 0) & (part > -500), part, grid)
            except rasterio.errors.RasterioIOError:
                pass  # open sea has no file
    low, high = float(np.percentile(grid, 0.2)), float(np.percentile(grid, 99.9))
    out = ROOT / "public/sat/land"
    out.mkdir(exist_ok=True)
    Image.fromarray((np.clip((grid - low) / max(high - low, 1), 0, 1) * 255).astype("uint8")).save(out / f"{id}.png", optimize=True)
    sat.tone(pixels).save(out / f"{id}.webp", quality=74)
    day = re.search(r"_(\d{8})_", scene).group(1)
    return id, round(high - low), f"{day[:4]}-{day[4:6]}-{day[6:]}"


def main():
    p = argparse.ArgumentParser(description=__doc__, formatter_class=argparse.RawDescriptionHelpFormatter)
    p.add_argument("job", choices=["scenes", "land", "series"])
    p.add_argument("id", nargs="?")
    p.add_argument("lat", type=float, nargs="?")
    p.add_argument("lon", type=float, nargs="?")
    p.add_argument("--km", type=float, default=30)
    p.add_argument("--when", nargs="+", help="months, like 2024-01")
    a = p.parse_args()
    rows = sightings()

    if a.job == "scenes":
        with ThreadPoolExecutor(8) as pool:
            for id, scene in pool.map(scene_for, rows):
                print(id, scene)
                if scene:
                    save("scenes", id, scene)
    elif a.job == "land":
        rows = [r for r in rows if a.id in (None, r[0])]
        with ThreadPoolExecutor(8) as pool:
            for id, relief, day in pool.map(land, rows):
                print(id, relief, "m", day)
                save("relief", id, relief)
                save("landDay", id, day)
    else:
        def best(month):
            y, m = map(int, month.split("-"))
            with ThreadPoolExecutor(8) as pool:
                ranked = sorted(pool.map(sat.cloud, sat.scenes(square(a.lat, a.lon), y, m)))
            for _, scene, name in ranked[:4]:
                pixels = sat.read(scene, a.lat, a.lon, a.km)
                if (pixels.sum(2) == 0).mean() < 0.02:
                    return re.search(r"_(\d{8})_", name).group(1), pixels
            return None

        with ThreadPoolExecutor(5) as pool:
            frames = [f for f in pool.map(best, a.when) if f]
        # One tone for the whole series, so a change in the photo is a change in the place.
        out = ROOT / "public/sat/series"
        out.mkdir(exist_ok=True)
        dates = []
        for day, pixels in frames:
            date = f"{day[:4]}-{day[4:6]}-{day[6:]}"
            curve = np.clip(pixels / 255 * 1.15, 0, 1) ** 0.72
            Image.fromarray((curve * 255).astype("uint8")).resize((1200, 750), Image.LANCZOS).save(out / f"{a.id}-{date}.webp", quality=66)
            dates.append(date)
        print(a.id, dates)
        save("series", a.id, dates)


if __name__ == "__main__":
    main()
