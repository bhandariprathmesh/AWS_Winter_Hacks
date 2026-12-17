# Frost Guard — Project Write-Up

## Problem
Sudden nighttime temperature drops and radiation frost on clear, calm nights can damage high-value crops such as grape, tomato, and onion—especially in low-lying pockets where cold air settles. General district forecasts do not account for farm-level topography, exact coldest-hour windows, or crop-specific protective actions farmers can take the evening before.

## Solution
Frost Guard is a farm-specific cold-risk warning system built for AWS Winter Hacks (17–20 Dec 2026). Given a farm's location (`lat`, `lon`), `crop`, `stage`, and `irrigation` type, the risk engine fetches 48-hour hourly forecast and surrounding elevation data from Open-Meteo, scores cold risk (`LOW`, `MODERATE`, `HIGH`, `CRITICAL`), identifies the risk window, explains why the risk triggered, and outputs actionable crop advice.

## What Is Unique
- **Valley score (`valley_penalty`):** Compares the farm's elevation against 8 surrounding points (~1 km grid) and subtracts up to `2.0°C` (1 °C per 10 m lower) during calm, clear hours (`wind < 8` km/h and `cloud < 30%`).
- **Risk window (`from` / `to`):** Reports the contiguous time window where estimated temperature stays at or below the crop's moderate threshold (`null` when `LOW`).
- **"Why this alert?" (`reasons`):** Lists the coldest hour, temperature, calm/clear radiation-frost flag, and any low-lying terrain penalty.
- **Past-night replay (`replay()`):** Re-runs the same rules on Open-Meteo recorded archive weather for a chosen historical night (demonstrated in `docs/replay_demo.json` for a grape farm near Niphad on `2025-12-11`).
- **Localized farmer alerts *(planned)*:** Hindi voice audio and Marathi text alerts tailored to the farm's language preference.

## Where AWS Fits (`ap-south-1`)
- **Built today:** Standard-library Python 3.12 risk engine (`engine/risk.py`), unit tests (`engine/test_risk.py`), Niphad replay scan (`engine/find_cold_nights.py`), mock/replay outputs (`docs/sample_result.json`, `docs/replay_demo.json`), and DynamoDB/Lambda integration notes (`docs/INTEGRATION.md`).
- **React + Tailwind on AWS Amplify *(planned)*:** Farm registration form, map picker, risk dashboard, hourly graph, simulate button, audio player, and alert history UI.
- **Amazon Cognito *(planned)*:** User authentication for farm owners.
- **Amazon API Gateway + AWS Lambda (Python 3.12 via SAM) *(planned)*:** Serves `/farms`, `/farms/{id}/risk`, `/farms/{id}/alerts`, and `/farms/{id}/simulate` using `assess()` and `replay()`.
- **Amazon DynamoDB *(planned)*:** Stores `Farms` (key `farmId`) and `Alerts` (keys `farmId`, `time`), converting engine floats to `Decimal`.
- **Amazon EventBridge *(planned)*:** Scheduled checks every 30 minutes to evaluate upcoming nights.
- **Amazon SNS, Amazon Polly, Amazon Translate, and Amazon S3 *(planned)*:** Translates advisories (e.g., Marathi text), synthesizes Hindi voice audio stored in S3, and sends SMS alerts.
- **Amazon CloudWatch *(planned)*:** Logging, metrics, and budget alerts.

## Limits and Assumptions
- **Provisional temperature bands:** The thresholds in `engine/risk.py` (`grape`: 12/8/4 °C, `tomato`: 10/4/2 °C, `onion`: 6/4/2 °C) are provisional estimates and have not been calibrated against field trials.
- **Weather-model and gridded elevation data:** Forecasts, archive replays, and terrain elevations come from Open-Meteo models/grids rather than on-farm thermometers or local weather stations.
- **Not tested on real farms:** Frost Guard is a hackathon prototype and has not been validated with live farm deployments or confirmed crop-damage records.
- **Simulated vs. recorded demos:** `simulate=True` (`docs/sample_result.json`) injects a synthetic `2.0°C` cold wave (`03:00`–`06:00`) for testing; `replay()` (`docs/replay_demo.json`) reflects recorded weather data, not a past forecast or confirmed crop damage.
- **Provisional non-grape advice:** Grape advice cites ICAR-NRC Grapes, while tomato and onion advice in `engine/risk.py` is currently provisional (see `docs/ADVICE_REVIEW.md`).
