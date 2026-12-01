"""Regenerate the offline atlas from the two upstream downloads listed in src/map/SOURCES.md.

Usage: python3 scripts/generate-map.py timezones-with-oceans.geojson.zip ne_110m_land.geojson
Requires mapshaper 0.8.16 on PATH, or pass its executable with --mapshaper.
"""
import argparse
import hashlib
import json
import math
from pathlib import Path
import shutil
import subprocess
import tempfile
import zipfile


def verify(path, checksum):
    digest = hashlib.sha256()
    with path.open("rb") as source:
        for chunk in iter(lambda: source.read(1024 * 1024), b""):
            digest.update(chunk)
    if digest.hexdigest() != checksum:
        raise ValueError(f"Unexpected SHA-256 for {path}")


def project(point):
    longitude, latitude = point
    # Clamp at the Web Mercator limit before projecting the polar caps.
    phi = math.radians(max(-85.05112878, min(85.05112878, latitude)))
    return round((longitude + 180) * 100), round((math.pi - math.asinh(math.tan(phi))) * 18000 / math.pi)


def path_for(geometry):
    polygons = geometry["coordinates"]
    if geometry["type"] == "Polygon":
        polygons = [polygons]
    segments = []
    for polygon in polygons:
        for ring in polygon:
            points = []
            for position in ring[:-1]:
                point = project(position)
                if not points or points[-1] != point:
                    points.append(point)
            if len(set(points)) < 3:
                continue
            x, y = points[0]
            segments.append(f"M{x},{y}l")
            for next_x, next_y in points[1:]:
                segments.append(f"{next_x-x},{next_y-y} ")
                x, y = next_x, next_y
            segments.append("z")
    return "".join(segments)


def main():
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("zones", type=Path)
    parser.add_argument("land", type=Path)
    parser.add_argument("--mapshaper", default="mapshaper")
    args = parser.parse_args()
    verify(args.zones, "838b3c9161e09ee944edb64cc4d9e4d2eb3ad0a3ec3d8d6a1520a5f8f6e21ac9")
    verify(args.land, "9e0729ee253ca7d7a5c4ae9395fb1902264c5377c52e224d13dd85010e2835d9")
    with tempfile.TemporaryDirectory() as work:
        full = Path(work) / "zones.geojson"
        reduced = Path(work) / "reduced.geojson"
        with zipfile.ZipFile(args.zones) as archive, full.open("wb") as output:
            with archive.open("combined-with-oceans.json") as source:
                shutil.copyfileobj(source, output)
        # Simplify shared arcs only once, including both sides of land/ocean boundaries.
        subprocess.run([args.mapshaper, str(full), "-simplify", "weighted", "interval=4km",
                        "keep-shapes", "-o", "format=geojson", str(reduced)], check=True)
        zones = {f["properties"]["tzid"]: path_for(f["geometry"])
                 for f in json.loads(reduced.read_text())["features"]}
    if not all(zones.values()):
        raise ValueError("A zone disappeared during simplification")
    land = "".join(path_for(f["geometry"]) for f in json.loads(args.land.read_text())["features"])
    target = Path(__file__).resolve().parents[1] / "src/map/world.json"
    target.write_text(json.dumps({"land": land, "zones": dict(sorted(zones.items()))},
                                 indent=1, ensure_ascii=True) + "\n", encoding="utf-8")


if __name__ == "__main__":
    main()
