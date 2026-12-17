"""Find the coldest recorded nights (2025-11-01 to 2026-02-28) near Niphad using replay()."""
import json
from datetime import date, timedelta
from pathlib import Path
import risk

FARM = {
    "farmId": "niphad-demo",
    "crop": "grape",
    "stage": "berry",
    "irrigation": "drip",
    "lat": 20.08,
    "lon": 74.11,
}
START_DATE = date(2025, 11, 1)
END_DATE = date(2026, 2, 28)
ARCHIVE_URL = "https://archive-api.open-meteo.com/v1/archive"
REPLAY_LABEL = (
    "Recorded weather (Open-Meteo archive) — not a past forecast "
    "or confirmed crop damage."
)


def find_cold_nights(farm=FARM, start=START_DATE, end=END_DATE):
    """Run risk.replay() across [start, end] while caching bulk archive weather & elevations."""
    lat, lon = float(farm["lat"]), float(farm["lon"])
    fetch_start = (start - timedelta(days=1)).strftime("%Y-%m-%d")
    fetch_end = end.strftime("%Y-%m-%d")

    all_rows = risk._weather(ARCHIVE_URL, lat, lon, start_date=fetch_start, end_date=fetch_end)
    elevations = risk.fetch_elevations(lat, lon)

    orig_weather = risk._weather
    orig_elevations = risk.fetch_elevations
    try:
        def cached_weather(url, _lat, _lon, **extra):
            s, e = extra["start_date"], extra["end_date"]
            return [r for r in all_rows if s <= r["time"][:10] <= e]

        risk._weather = cached_weather
        risk.fetch_elevations = lambda _lat, _lon: elevations

        results = []
        cur = start
        while cur <= end:
            ds = cur.strftime("%Y-%m-%d")
            results.append((ds, risk.replay(farm, ds)))
            cur += timedelta(days=1)
    finally:
        risk._weather = orig_weather
        risk.fetch_elevations = orig_elevations

    results.sort(key=lambda item: (item[1]["minTemp"], item[0]))
    return results


def main():
    ranked = find_cold_nights()
    print("Top 5 coldest nights (2025-11-01 to 2026-02-28) near Niphad (recorded weather):")
    for ds, res in ranked[:5]:
        window = f"{res['from']} -> {res['to']}" if res["from"] else "none (LOW)"
        print(f"  {ds}: minTemp={res['minTemp']}°C | risk={res['risk']} | window={window}")

    coldest_date, coldest_res = ranked[0]
    payload = {
        "label": REPLAY_LABEL,
        "date": coldest_date,
        **coldest_res,
    }
    out_path = Path(__file__).resolve().parent.parent / "docs" / "replay_demo.json"
    out_path.write_text(json.dumps(payload, indent=2, ensure_ascii=False) + "\n", encoding="utf-8")
    print(f"Saved coldest night ({coldest_date}) to {out_path}")


if __name__ == "__main__":
    main()
