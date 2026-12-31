"""Get a real satellite photo for a story. Copernicus Sentinel-2, free and open licence.

    pip install rasterio mgrs pillow numpy
    python3 scripts/satellite.py coral -20.04 150.14 --km 28 --years 2024 2025 --months 6 7 8 9

Looks for the clearest day, then saves public/sat/<id>.webp and public/sat/small/<id>.webp.
Copy the printed date into src/lib/sightings.ts, and look at the photo before you use it.
"""
import argparse, json, re, urllib.request
from concurrent.futures import ThreadPoolExecutor
from pathlib import Path

import mgrs, numpy as np, rasterio
from PIL import Image
from rasterio.warp import transform
from rasterio.windows import Window

BUCKET = "https://sentinel-cogs.s3.us-west-2.amazonaws.com/"
OUT = Path(__file__).resolve().parent.parent / "public" / "sat"
W, H = 1600, 1000


def text(url):
    return urllib.request.urlopen(url, timeout=40).read().decode()


def scenes(square, year, month):
    prefix = f"sentinel-s2-l2a-cogs/{int(square[:-3])}/{square[-3]}/{square[-2:]}/{year}/{month}/"
    listing = text(f"{BUCKET}?list-type=2&prefix={prefix}&delimiter=/")
    return re.findall(f"<Prefix>({re.escape(prefix)}[^<]+)</Prefix>", listing)


def cloud(scene):
    name = scene.rstrip("/").split("/")[-1]
    try:
        info = json.loads(text(f"{BUCKET}{scene}{name}.json"))["properties"]
    except OSError:
        # A day whose notes are missing from the archive: it goes last instead of stopping the search.
        return 1000, scene, name
    return info.get("eo:cloud_cover", 100) + info.get("s2:nodata_pixel_percentage", 0) / 2, scene, name


def read(scene, lat, lon, km):
    with rasterio.open(f"{BUCKET}{scene}TCI.tif") as photo:
        x, y = transform("EPSG:4326", photo.crs, [lon], [lat])
        row, col = photo.index(x[0], y[0])
        wide, high = int(km * 100), int(km * 100 * H / W)
        left = min(max(0, col - wide // 2), photo.width - wide)
        top = min(max(0, row - high // 2), photo.height - high)
        return np.moveaxis(photo.read(window=Window(left, top, wide, high), out_shape=(3, H, W)), 0, 2)


def tone(pixels):
    """Lift the shadows evenly. Nothing is painted in or out."""
    a = pixels / 255
    low = np.percentile(a.max(2), 1) * 0.7
    a = np.clip((a - low) / (1 - low), 0, 1)
    a = a ** np.clip(np.log(0.36) / np.log(max(np.median(a.max(2)), 0.04)), 0.55, 1.05)
    return Image.fromarray((a * 255).astype("uint8"))


def main():
    p = argparse.ArgumentParser(description=__doc__, formatter_class=argparse.RawDescriptionHelpFormatter)
    p.add_argument("id")
    p.add_argument("lat", type=float)
    p.add_argument("lon", type=float)
    p.add_argument("--km", type=float, default=40)
    p.add_argument("--years", type=int, nargs="+", required=True)
    p.add_argument("--months", type=int, nargs="+", default=list(range(1, 13)))
    a = p.parse_args()

    square = mgrs.MGRS().toMGRS(a.lat, a.lon, MGRSPrecision=0)
    with ThreadPoolExecutor(12) as pool:
        found = pool.map(lambda ym: scenes(square, *ym), [(y, m) for y in a.years for m in a.months])
        ranked = sorted(pool.map(cloud, [s for group in found for s in group]))
    for score, scene, name in ranked[:8]:
        pixels = read(scene, a.lat, a.lon, a.km)
        if (pixels.sum(2) == 0).mean() < 0.02:
            break
    else:
        raise SystemExit("No clear photo covers this place. Try other months or years.")

    photo = tone(pixels)
    (OUT / "small").mkdir(parents=True, exist_ok=True)
    photo.save(OUT / f"{a.id}.webp", quality=74, method=6)
    photo.resize((480, 300)).save(OUT / "small" / f"{a.id}.webp", quality=74, method=6)
    day = name.split("_")[2]
    print(f"{a.id}: taken {day[:4]}-{day[4:6]}-{day[6:]}, cloud score {score:.1f}")


if __name__ == "__main__":
    main()
