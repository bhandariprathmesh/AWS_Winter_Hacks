"""Risk assessment wrapper with DynamoDB WeatherCache (30-min TTL)."""
import os
import sys
import time
from datetime import datetime, timedelta, timezone
from db import get_table, to_ddb

IST = timezone(timedelta(hours=5, minutes=30))
CACHE_TTL_SECONDS = 1800  # 30 minutes

# Allow importing engine/risk.py when running in the repo or when bundled into src/
_ENGINE_DIR = os.path.abspath(os.path.join(os.path.dirname(__file__), "..", "..", "engine"))
if os.path.isdir(_ENGINE_DIR) and _ENGINE_DIR not in sys.path:
    sys.path.insert(0, _ENGINE_DIR)

try:
    import risk as _engine_risk
except ImportError:
    _engine_risk = None


def _farms_table():
    return get_table("FARMS_TABLE", "FrostGuard-Farms")


def _cache_table():
    return get_table("WEATHER_CACHE_TABLE", "FrostGuard-WeatherCache")


def _to_float(val):
    if isinstance(val, list):
        return [_to_float(x) for x in val]
    if isinstance(val, dict):
        return {k: _to_float(v) for k, v in val.items()}
    if hasattr(val, "__float__") and not isinstance(val, (int, float, bool)):
        return float(val)
    return val


def _mock_assess(farm, simulate=False):
    now = datetime.now(IST).replace(minute=0, second=0, microsecond=0)
    hourly = [
        {
            "time": (now + timedelta(hours=h)).strftime("%Y-%m-%dT%H:00"),
            "temp": 2.0 if simulate and 0 <= h < 4 else 14.0,
            "humidity": 82,
            "dewPoint": 4.0,
            "wind": 3.0,
        }
        for h in range(8)
    ]
    return {
        "farmId": farm.get("farmId"),
        "crop": farm["crop"].lower(),
        "stage": farm.get("stage"),
        "risk": "CRITICAL" if simulate else "LOW",
        "minTemp": 2.0 if simulate else 14.0,
        "from": hourly[0]["time"] if simulate else None,
        "to": hourly[3]["time"] if simulate else None,
        "reasons": ["Mock cold wave"] if simulate else ["Mock normal forecast"],
        "advice": ["Mock advice: cover plants"] if simulate else ["No action needed."],
        "simulated": simulate,
        "hourly": hourly,
    }


def get_cached_weather(lat, lon):
    key = f"{round(float(lat), 2)}:{round(float(lon), 2)}"
    now = int(time.time())
    res = _cache_table().get_item(Key={"cacheKey": key})
    item = res.get("Item")
    if item and int(item.get("ttl", 0)) > now:
        return _to_float(item["hourly"]), _to_float(item["elevations"])

    if _engine_risk is None:
        return None, None

    hourly = _engine_risk.fetch_forecast(float(lat), float(lon))
    elevations = _engine_risk.fetch_elevations(float(lat), float(lon))
    _cache_table().put_item(
        Item=to_ddb(
            {
                "cacheKey": key,
                "hourly": hourly,
                "elevations": elevations,
                "ttl": now + CACHE_TTL_SECONDS,
            }
        )
    )
    return hourly, elevations


def assess_farm(farm, simulate=False):
    if _engine_risk is None:
        return _mock_assess(farm, simulate=simulate)
    hourly, elevations = get_cached_weather(farm["lat"], farm["lon"])
    return _engine_risk.assess(farm, simulate=simulate, hourly=hourly, elevations=elevations)


def get_farm(farm_id):
    res = _farms_table().get_item(Key={"farmId": farm_id})
    return res.get("Item")
