# Frost Guard — Project Write-Up

- **Event:** AWS Winter Hacks (17–20 Dec 2026)
- **Region:** `ap-southeast-2`
- **Live URL:** https://aws-winter-hacks-6a5tjv.amplify.app
- **Team:** [FILL IN]

## Problem
Sudden nighttime temperature drops and radiation frost on clear, calm nights can damage high-value crops such as grape, tomato, and onion—especially in low-lying pockets where cold air settles. General district forecasts do not account for farm-level topography, exact coldest-hour windows, or crop-specific protective actions farmers can take the evening before.

## Solution
Frost Guard is a farm-specific cold-risk warning system. Given a farm's location (`lat`, `lon`), `crop`, `stage`, and `irrigation` type, the risk engine fetches 48-hour hourly forecast and surrounding elevation data from Open-Meteo, scores cold risk (`LOW`, `MODERATE`, `HIGH`, `CRITICAL`), identifies the risk window, explains why the risk triggered, and outputs actionable crop advice and alerts.

## What Is Unique
- **Valley score (`valleyPenalty`):** Compares the farm's elevation against 8 surrounding points (~1 km grid) and subtracts up to `2.0°C` (1 °C per 10 m lower) during calm, clear hours (`wind < 8` km/h and `cloud < 30%`).
- **Risk window (`from` / `to`):** Reports the contiguous time window where estimated temperature stays at or below the crop's moderate threshold (`null` when `LOW`).
- **"Why this alert?" (`reasons`):** Lists the coldest hour, temperature, calm/clear radiation-frost flag, and any low-lying terrain penalty.
- **Past-night replay (`replay()`):** Re-runs the same rules on Open-Meteo recorded archive weather for a chosen historical night (demonstrated in `docs/replay_demo.json` for a grape farm near Niphad on `2025-12-11`).
- **Hindi voice alerts:** Uses Amazon Polly audio stored in Amazon S3 alongside localized alert text.

## Where AWS Fits (`ap-southeast-2`)
- **AWS Amplify:** Hosts the React + Tailwind frontend dashboard, farm registration, map picker, forecast graph, and alert history UI.
- **Amazon Cognito:** User authentication and JWT authorization for farm owners.
- **Amazon API Gateway & AWS Lambda (deployed via AWS SAM, Python 3.12):** Serves farm, risk, simulate, and alert endpoints backed by `engine/risk.py` and `alerts/`.
- **Amazon DynamoDB:** Stores `Farms`, `Alerts`, and 30-minute `WeatherCache` records.
- **Amazon EventBridge:** Triggers scheduled checks every 30 minutes.
- **Amazon SNS, Amazon Polly, & Amazon S3:** Delivers alert notifications (email as primary channel; SMS optional if SNS sandbox allows) and generates/stores Hindi MP3 audio in S3.
- **Amazon CloudWatch & AWS Budgets:** Logs Lambda execution and enforces monthly spend alerts.

## Limits
- **Provisional temperature bands:** Crop thresholds in `engine/risk.py` (`grape`: 12/8/4 °C, `tomato`: 10/4/2 °C, `onion`: 6/4/2 °C) are provisional estimates and have not been calibrated against field trials.
- **Weather-model and gridded elevation data:** Forecasts, archive replays, and elevations come from Open-Meteo models/grids rather than on-farm thermometers or local weather stations.
- **Not tested on real farms:** Frost Guard is a hackathon prototype and has not been validated with live farm deployments or confirmed crop-damage records.
- **Simulated vs. recorded demos:** `simulate=True` (`docs/sample_result.json`) injects a synthetic `2.0°C` cold wave (`03:00`–`06:00`) for testing; `replay()` (`docs/replay_demo.json`) reflects recorded weather data, not a past forecast or confirmed crop damage.
- **Provisional non-grape advice:** Grape advice cites ICAR-NRC Grapes, while tomato and onion advice in `engine/risk.py` is provisional (see `docs/ADVICE_REVIEW.md`).
- **Alert delivery constraints:** SNS email alerts require confirming the subscription first, SNS SMS sandbox limits delivery to verified numbers, and S3 presigned audio links expire after 1 hour.
