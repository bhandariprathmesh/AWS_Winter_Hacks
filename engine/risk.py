"""Frost Guard risk engine (standard library only)."""
import json, math, urllib.request
from datetime import datetime, timedelta, timezone
from urllib.parse import urlencode

IST = timezone(timedelta(hours=5, minutes=30))
# Upper limits in °C: (moderate, high, critical). Provisional estimates.
BANDS = {"grape": (12, 8, 4), "tomato": (10, 4, 2), "onion": (6, 4, 2)}
FIELDS = {"temp": "temperature_2m", "humidity": "relative_humidity_2m",
          "dewPoint": "dew_point_2m", "wind": "wind_speed_10m", "cloud": "cloud_cover"}
GRAPE_SRC = "https://www.nrcgrapes.in/archives-Weekly%20Advisory/English%20Advisory%2005-12-2024-%2011-12-2024%20-%20Copy.pdf"

def _get(url, params):
    with urllib.request.urlopen(f"{url}?{urlencode(params)}", timeout=10) as r:
        return json.load(r)

def _weather(url, lat, lon, **extra):
    h = _get(url, {"latitude": lat, "longitude": lon, "timezone": "Asia/Kolkata",
                   "hourly": ",".join(FIELDS.values()), **extra})["hourly"]
    rows = [{"time": t, **{k: h[v][i] for k, v in FIELDS.items()}} for i, t in enumerate(h["time"])]
    return [r for r in rows if None not in r.values()]

def fetch_forecast(lat, lon):
    now = datetime.now(IST).strftime("%Y-%m-%dT%H:00")
    rows = _weather("https://api.open-meteo.com/v1/forecast", lat, lon, forecast_days=3)
    return [r for r in rows if r["time"] >= now][:48]

def fetch_elevations(lat, lon):
    """Farm first, then 8 points about 1 km around it."""
    dlat = 1 / 111
    dlon = dlat / math.cos(math.radians(lat))
    pts = [(lat, lon)] + [(lat + y * dlat, lon + x * dlon)
                          for y in (-1, 0, 1) for x in (-1, 0, 1) if x or y]
    return _get("https://api.open-meteo.com/v1/elevation",
                {"latitude": ",".join(f"{p[0]:.5f}" for p in pts),
                 "longitude": ",".join(f"{p[1]:.5f}" for p in pts)})["elevation"]

def valley_penalty(elevations):
    depth = sum(elevations[1:]) / len(elevations[1:]) - elevations[0]
    return round(min(2.0, max(0.0, depth / 10)), 1)  # 10 m lower = 1 °C, max 2

def _advice(crop, level, stage, irrigation):
    if level == "LOW":
        return ["No action needed. Check again this evening."]
    water = str(irrigation or "").lower() not in ("", "none", "no", "false")
    tips = ["Irrigate lightly in the evening to keep the soil moist."] if water else []
    if crop == "grape":
        tips.append("Mulch the soil around the vines.")
        if stage not in ("veraison", "ripening", "harvest"):
            tips.append("Cover bunches with paper before colour change starts.")
        tips.append(f"Source (ICAR-NRC Grapes): {GRAPE_SRC}")
    else:
        tips.append("Cover young or sensitive plants before dusk; remove covers after sunrise."
                    if crop == "tomato" else "Inspect the crop early in the morning.")
        tips.append("Provisional advice: confirm with your local agriculture officer.")
    return tips

def assess(farm, simulate=False, hourly=None, elevations=None):
    crop = farm["crop"].lower()
    if crop not in BANDS:
        raise ValueError(f"Unsupported crop: {crop}")
    lat, lon = float(farm["lat"]), float(farm["lon"])
    hourly = [dict(r) for r in (hourly or fetch_forecast(lat, lon))]
    if not hourly:
        raise RuntimeError("No weather data")
    penalty = valley_penalty(elevations or fetch_elevations(lat, lon))

    if simulate:  # cold wave on the first 03:00-06:00 block
        cold = [r for r in hourly if 3 <= int(r["time"][11:13]) <= 6][:4] or hourly[:4]
        for r in cold:
            r.update(temp=2.0, humidity=85, dewPoint=0.0, wind=3.0, cloud=0)

    calm = [r["wind"] < 8 and r["cloud"] < 30 for r in hourly]
    adj = [r["temp"] - (penalty if c else 0) for r, c in zip(hourly, calm)]
    i = min(range(len(adj)), key=adj.__getitem__)
    low = round(adj[i], 1)
    moderate, high, critical = BANDS[crop]
    level = ("CRITICAL" if low <= critical else "HIGH" if low <= high
             else "MODERATE" if low <= moderate else "LOW")

    start = end = None
    reasons = [f"Lowest estimated temperature {low}°C at {hourly[i]['time'].replace('T', ' ')}"]
    if level != "LOW":
        a = b = i
        while a > 0 and adj[a - 1] <= moderate:
            a -= 1
        while b < len(adj) - 1 and adj[b + 1] <= moderate:
            b += 1
        start, end = hourly[a]["time"], hourly[b]["time"]
    if calm[i]:
        reasons.append("Calm, clear weather at the coldest hour")
        if penalty:
            reasons.append(f"Low-lying farm: {penalty}°C subtracted")

    return {"farmId": farm.get("farmId"), "crop": crop, "stage": farm.get("stage"),
            "risk": level, "minTemp": low, "from": start, "to": end, "reasons": reasons,
            "advice": _advice(crop, level, farm.get("stage"), farm.get("irrigation")),
            "simulated": simulate,
            "valleyPenalty": penalty,
            "bands": {"moderate": moderate, "high": high, "critical": critical},
            "hourly": [{k: r[k] for k in ("time", "temp", "humidity", "dewPoint", "wind")}
                       for r in hourly]}

def replay(farm, date):
    """Run the rules on recorded weather for the night ending on date (YYYY-MM-DD)."""
    d = datetime.strptime(date, "%Y-%m-%d")
    prev = (d - timedelta(days=1)).strftime("%Y-%m-%d")
    rows = _weather("https://archive-api.open-meteo.com/v1/archive",
                    float(farm["lat"]), float(farm["lon"]), start_date=prev, end_date=date)
    night = [r for r in rows if f"{prev}T18:00" <= r["time"] <= f"{date}T09:00"]
    return assess(farm, hourly=night)

if __name__ == "__main__":
    demo = {"farmId": "f1", "crop": "grape", "stage": "berry", "irrigation": "drip",
            "lat": 19.88, "lon": 74.48}
    out = assess(demo)
    out.pop("hourly")
    print(json.dumps(out, indent=2, ensure_ascii=False))