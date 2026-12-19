# Frost Guard

Farm-specific evening-before cold and frost risk warning system built for **AWS Winter Hacks** (`ap-southeast-2`).

- **Live URL:** https://aws-winter-hacks-6a5tjv.amplify.app
- **Team:** [FILL IN]

## Problem

Unexpected nighttime temperature drops and calm, clear low-lying microclimates can damage sensitive crops (grape, tomato, onion) before farmers have time to act.

## Flow

1. Farmer registers a farm (`crop`, `lat`, `lon`, `stage`, `irrigation`, `language`).
2. `engine/risk.py` fetches 48-hour forecast and 9-point elevation data from Open-Meteo, applies a valley penalty on calm, clear hours, and returns risk level, `bands`, `valleyPenalty`, `from`/`to` window, `reasons`, and `advice`.
3. Backend and alert handlers store results and send notifications (email primary, SMS optional if sandbox allows) with Hindi audio links, displayed in the web dashboard.

## AWS Services (`ap-southeast-2`)

- **AWS Amplify** — React + Tailwind frontend hosting
- **Amazon Cognito** — user authentication
- **Amazon API Gateway** — REST API endpoints
- **AWS Lambda** (Python 3.12) & **AWS SAM** — serverless compute and IaC deployment
- **Amazon DynamoDB** — `Farms`, `Alerts`, and `WeatherCache` tables
- **Amazon EventBridge** — scheduled 30-minute cold-risk checks
- **Amazon SNS** — alert notifications (email / optional SMS)
- **Amazon Polly** & **Amazon S3** — Hindi voice synthesis and MP3 audio storage
- **Amazon CloudWatch** & **AWS Budgets** — logs and cost alerts

## Running Engine Tests

```powershell
cd engine
python -m unittest -v
python risk.py
```

## Limits

- Risk `bands` in [engine/risk.py](engine/risk.py) (`grape`: 12/8/4 °C, `tomato`: 10/4/2 °C, `onion`: 6/4/2 °C) are provisional estimates.
- Forecasts, replays, and elevations come from Open-Meteo weather-model/gridded data rather than on-farm sensors, and the system has not been tested on real farms.
- Non-grape advice is provisional (see [docs/ADVICE_REVIEW.md](docs/ADVICE_REVIEW.md)).
- SNS email requires subscription confirmation, SNS SMS sandbox only delivers to verified numbers, and S3 presigned audio links expire after 1 hour.
