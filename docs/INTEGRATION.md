# Frost Guard Engine Integration

Python runtime: **Python 3.12** (AWS Lambda target). Standard library only (`engine/risk.py`).

## Calling the Engine

```python
from engine.risk import assess, replay

farm = {
    "farmId": "f1",
    "crop": "grape",       # required: "grape" | "tomato" | "onion"
    "lat": 19.88,          # required: float
    "lon": 74.48,          # required: float
    "stage": "berry",      # optional (e.g. veraison/ripening/harvest)
    "irrigation": "drip",  # optional (empty/"none"/"no"/"false" = no irrigation tip)
}

# 48-hour forecast risk (pass simulate=True for a 03:00-06:00 cold-wave demo)
result = assess(farm, simulate=False)

# Historical night replay (18:00 previous day to 09:00 on date, YYYY-MM-DD)
past = replay(farm, "2026-01-10")
```

## Required `farm` Fields

- `crop`: `"grape"`, `"tomato"`, or `"onion"` (case-insensitive)
- `lat`: latitude (float or numeric string)
- `lon`: longitude (float or numeric string)
- Optional: `farmId`, `stage`, `irrigation`

## Output Notes

- `risk`: `"LOW"`, `"MODERATE"`, `"HIGH"`, or `"CRITICAL"`.
- `from` and `to`: ISO timestamp strings for the contiguous risk window (`<= moderate` threshold), or `null` (`None`) when `risk == "LOW"`.
- `valleyPenalty`: numeric penalty (`0.0` to `2.0` °C) subtracted on calm, clear hours (`wind < 8`, `cloud < 30`).
- `bands`: `{"moderate": int, "high": int, "critical": int}` upper temperature limits (°C) for the farm's crop.
- `hourly`: list of hourly weather dicts (`time`, `temp`, `humidity`, `dewPoint`, `wind`).

## DynamoDB Float Conversion

`boto3` DynamoDB tables reject Python `float` values. Convert floats (such as `minTemp` and `hourly` values) to `Decimal` before saving:

```python
import json
from decimal import Decimal

item = json.loads(json.dumps(result), parse_float=Decimal)
```
