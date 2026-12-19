# Frost Guard

Farm-specific evening-before cold and frost risk warning system built for **AWS Winter Hacks** (`ap-southeast-2`).

- **Live URL:** https://aws-winter-hacks-6a5tjv.amplify.app
- **Team:** [NAME] (M1), [NAME] (M2), [NAME] (M3), [NAME] (M4)

## Problem

Unexpected nighttime temperature drops and calm, clear low-lying microclimates can damage sensitive crops (grape, tomato, onion) before farmers have time to act.

## Flow

1. Farmer registers a farm (`crop`, `lat`, `lon`, `stage`, `irrigation`, `language`, `email`).
2. `engine/risk.py` fetches 48-hour forecast and 9-point elevation data from Open-Meteo, applies a valley penalty on calm, clear hours, and returns risk level, `bands`, `valleyPenalty`, `from`/`to` window, `reasons`, and `advice`.
3. Backend and alert handlers store results and send alerts primarily via **Amazon SES** (email with the Polly voice MP3 attached; farmers verify their email once). **Amazon SNS** email is optional; SMS is built in code but cannot be delivered in this AWS project. Marathi text uses a Hindi voice (`hi-IN`) because Polly has no Marathi voice.

## AWS Services (`ap-southeast-2`)

- **AWS Amplify** — React + Tailwind frontend hosting
- **Amazon Cognito** — user authentication
- **Amazon API Gateway** — REST API endpoints
- **AWS Lambda** (Python 3.12) & **AWS SAM** — serverless compute and IaC deployment
- **Amazon DynamoDB** — `Farms`, `Alerts`, and `WeatherCache` tables
- **Amazon EventBridge** — scheduled 30-minute evening cold-risk checks
- **Amazon SES** — primary alert emails with voice MP3 attachment (one-time email verification)
- **Amazon SNS** — optional email alert channel
- **Amazon Polly** & **Amazon S3** — English (`en-IN`) and Hindi (`hi-IN`) voice synthesis and MP3 audio storage
- **Amazon CloudWatch** & **AWS Budgets** — logs and cost alerts

## Running Tests

```powershell
cd engine && python -m unittest -v
cd ../backend && python -m unittest discover -s tests -v
```

## Limits

- Risk `bands` in [engine/risk.py](engine/risk.py) (`grape`: 12/8/4 °C, `tomato`: 10/4/2 °C, `onion`: 6/4/2 °C) are provisional estimates.
- Forecasts, replays, and elevations come from Open-Meteo weather-model/gridded data rather than on-farm sensors, and the system has not been tested on real farms.
- Non-grape advice is provisional (see [docs/ADVICE_REVIEW.md](docs/ADVICE_REVIEW.md)).
- **SES sandbox** delivers only to verified email addresses (the farmer verifies once); **SNS email** is optional and requires subscription confirmation; **SMS** cannot be delivered in this AWS project; Polly has no Marathi voice so Marathi text uses a Hindi voice; S3 presigned audio links expire after 1 hour.
