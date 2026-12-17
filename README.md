# Frost Guard

Crop frost and cold-wave risk assessment tool for farms.

## Problem

Unexpected nighttime temperature drops and calm, clear low-lying microclimates can damage sensitive crops (such as grape, tomato, and onion) before farmers have time to act.

## Flow

1. Farm profile (`crop`, `lat`, `lon`, optional `stage` and `irrigation`) is passed to [engine/risk.py](engine/risk.py).
2. The engine fetches 48-hour hourly forecast data and surrounding elevation data from Open-Meteo, applies a valley cold-air pooling penalty on calm, clear hours, and determines the risk level, window (`from`/`to`), reasons, and crop-specific advice.
3. Backend/alerts layers deliver assessments and notifications to farmers, with a frontend dashboard for monitoring and simulation.

## Planned AWS Services

- **AWS Lambda** (Python 3.12, *planned*) — host backend API and `engine/risk.py`
- **Amazon API Gateway** (*planned*) — HTTP endpoints for farm assessment and replay
- **Amazon DynamoDB** (*planned*) — store farm profiles and risk results
- **Amazon EventBridge** (*planned*) — scheduled evening/nighttime risk checks
- **Amazon SNS** (*planned*) — send frost alerts to farmers

## Running Engine Tests

```powershell
cd engine
python -m unittest -v
python risk.py
```

> **Note:** Risk bands (`BANDS` in [engine/risk.py](engine/risk.py)) are provisional estimates, and non-grape advice is provisional.
