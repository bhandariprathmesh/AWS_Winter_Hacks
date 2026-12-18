"""Risk assessment wrapper with DynamoDB WeatherCache (30-min TTL)."""
import os
import sys
import time
from db import get_table, to_ddb

CACHE_TTL_SECONDS = 1800  # 30 minutes

try:
    import risk as _engine_risk
except ImportError:
    # Local repo fallback when running unit tests without running build.ps1 first.
    _ENGINE_DIR = os.path.abspath(os.path.join(os.path.dirname(__file__), "..", "..", "engine"))
    if os.path.isdir(_ENGINE_DIR) and _ENGINE_DIR not in sys.path:
        sys.path.insert(0, _ENGINE_DIR)
    import risk as _engine_risk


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


def get_cached_weather(lat, lon):
    key = f"{round(float(lat), 2)}:{round(float(lon), 2)}"
    now = int(time.time())
    res = _cache_table().get_item(Key={"cacheKey": key})
    item = res.get("Item")
    if item and int(item.get("ttl", 0)) > now:
        return _to_float(item["hourly"]), _to_float(item["elevations"])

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
    hourly, elevations = get_cached_weather(farm["lat"], farm["lon"])
    return _engine_risk.assess(farm, simulate=simulate, hourly=hourly, elevations=elevations)


def get_farm(farm_id):
    res = _farms_table().get_item(Key={"farmId": farm_id})
    return res.get("Item")
