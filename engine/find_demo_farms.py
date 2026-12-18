"""Find two nearby demo farms (3-8 km apart) near Niphad/Nashik/Kopargaon:
one with valley_penalty >= 1.5 and one near 0, using real Open-Meteo elevation data.
"""
import json
import math
from pathlib import Path
import risk

REGIONS = [
    ("Niphad", 20.08, 74.11),
    ("Nashik", 19.997, 73.789),
    ("Kopargaon", 19.88, 74.48),
    # Nearby hill-foothill pockets around Nashik/Niphad/Kopargaon if town centers are flat
    ("Nashik-West (Trimbak side)", 19.96, 73.62),
    ("Niphad-North (Chandwad side)", 20.22, 74.20),
    ("Sinnar-Kopargaon edge", 19.85, 74.08),
]
ELEVATION_URL = "https://api.open-meteo.com/v1/elevation"


def haversine_km(lat1, lon1, lat2, lon2):
    r = 6371.0
    p1, p2 = math.radians(lat1), math.radians(lat2)
    dp = math.radians(lat2 - lat1)
    dl = math.radians(lon2 - lon1)
    a = math.sin(dp / 2) ** 2 + math.cos(p1) * math.cos(p2) * math.sin(dl / 2) ** 2
    return 2 * r * math.asin(math.sqrt(a))


def scan_grid(lat0, lon0, half=4):
    """Fetch a (2*half+1)^2 ~1 km grid in one API call and score interior points."""
    dlat = 1 / 111
    dlon = dlat / math.cos(math.radians(lat0))
    rows = range(-half, half + 1)
    pts = [(round(lat0 + y * dlat, 5), round(lon0 + x * dlon, 5)) for y in rows for x in rows]
    elevs = risk._get(
        ELEVATION_URL,
        {"latitude": ",".join(f"{p[0]:.5f}" for p in pts),
         "longitude": ",".join(f"{p[1]:.5f}" for p in pts)},
    )["elevation"]

    size = 2 * half + 1
    grid_pts = [[pts[r * size + c] for c in range(size)] for r in range(size)]
    grid_el = [[elevs[r * size + c] for c in range(size)] for r in range(size)]

    scored = []
    for r in range(1, size - 1):
        for c in range(1, size - 1):
            center = grid_el[r][c]
            neighbors = [
                grid_el[r + dy][c + dx]
                for dy in (-1, 0, 1) for dx in (-1, 0, 1)
                if dy or dx
            ]
            pen = risk.valley_penalty([center] + neighbors)
            lat, lon = grid_pts[r][c]
            scored.append({"lat": lat, "lon": lon, "elev": center, "penalty": pen})
    return scored


def pick_pair():
    best = None
    for name, lat0, lon0 in REGIONS:
        pts = scan_grid(lat0, lon0, half=4)  # 9x9 = 81 points in 1 API call
        valleys = [p for p in pts if p["penalty"] >= 1.5]
        flats = [p for p in pts if p["penalty"] <= 0.1]
        for v in valleys:
            for f in flats:
                dist = haversine_km(v["lat"], v["lon"], f["lat"], f["lon"])
                if 3.0 <= dist <= 8.0:
                    score = (round(f["penalty"], 1), -v["penalty"], abs(dist - 5.0))
                    if best is None or score < best[0]:
                        best = (score, name, v, f, dist)
        if best is not None:
            break
    if best is None:
        raise RuntimeError("No matching valley/flat pair found within 3-8 km")
    _, region, v, f, dist = best

    # Verify both selected points directly with risk.fetch_elevations()
    v_elevs = risk.fetch_elevations(v["lat"], v["lon"])
    f_elevs = risk.fetch_elevations(f["lat"], f["lon"])
    v_pen = risk.valley_penalty(v_elevs)
    f_pen = risk.valley_penalty(f_elevs)
    dist = round(haversine_km(v["lat"], v["lon"], f["lat"], f["lon"]), 2)
    if v_pen < 1.5 or f_pen > 0.2 or not (3.0 <= dist <= 8.0):
        raise RuntimeError(f"Verification mismatch: v_pen={v_pen}, f_pen={f_pen}, dist={dist}")

    return {
        "region": region,
        "distanceKm": dist,
        "valleyFarm": {
            "name": f"{region} Valley Plot",
            "crop": "grape",
            "stage": "berry",
            "irrigation": "drip",
            "lat": v["lat"],
            "lon": v["lon"],
            "elevationM": round(v_elevs[0], 1),
            "surroundingAvgM": round(sum(v_elevs[1:]) / len(v_elevs[1:]), 1),
            "valleyPenalty": v_pen,
            "elevations": [round(x, 1) for x in v_elevs],
        },
        "flatFarm": {
            "name": f"{region} Flat Plot",
            "crop": "grape",
            "stage": "berry",
            "irrigation": "drip",
            "lat": f["lat"],
            "lon": f["lon"],
            "elevationM": round(f_elevs[0], 1),
            "surroundingAvgM": round(sum(f_elevs[1:]) / len(f_elevs[1:]), 1),
            "valleyPenalty": f_pen,
            "elevations": [round(x, 1) for x in f_elevs],
        },
    }


def main():
    result = pick_pair()
    out_path = Path(__file__).resolve().parent.parent / "docs" / "demo_farms.json"
    out_path.write_text(json.dumps(result, indent=2) + "\n", encoding="utf-8")
    v, f = result["valleyFarm"], result["flatFarm"]
    print(f"Region: {result['region']} | Distance: {result['distanceKm']} km")
    print(f"Valley: ({v['lat']}, {v['lon']}) elev={v['elevationM']}m avg_around={v['surroundingAvgM']}m penalty={v['valleyPenalty']}°C")
    print(f"Flat:   ({f['lat']}, {f['lon']}) elev={f['elevationM']}m avg_around={f['surroundingAvgM']}m penalty={f['valleyPenalty']}°C")
    print(f"Saved to {out_path}")


if __name__ == "__main__":
    main()
