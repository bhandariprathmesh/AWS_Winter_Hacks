# Frost Guard

Farm-specific evening-before cold and frost risk warning system for **AWS Winter Hacks** (`ap-southeast-2`).

- **Live URL:** https://aws-winter-hacks-6a5tjv.amplify.app
- **Demo Video:** [VIDEO LINK]

## Problem and Who It Helps

Sudden nighttime temperature drops and calm, clear radiation frost can injure sensitive crops before farmers have time to act, particularly in low-lying pockets where cold air settles and district-level forecasts miss farm-scale cooling. Frost Guard is built for **grape, onion, and tomato farmers in Maharashtra**.

## How It Works

1. **Farm:** A farmer signs in and registers a plot (`name`, `phone`, `email`, `lat`, `lon`, `crop`, `stage`, `irrigation`, `language`) via the map picker (`POST /farms`).
2. **Forecast:** `engine/risk.py` fetches a 48-hour hourly forecast and a 9-point (~1 km) elevation grid from Open-Meteo (cached for 30 minutes in DynamoDB `FrostGuard-WeatherCache`).
3. **Risk:** Evaluates hourly temperatures against crop thresholds and applies a calm, clear terrain cooling penalty (`wind < 8` km/h and `cloud < 30%`) to classify risk as `LOW`, `MODERATE`, `HIGH`, or `CRITICAL`.
4. **Advice:** Returns the contiguous risk window (`from` / `to`), `"Why this alert?"` explanations, and crop-stage/irrigation actions.
5. **Alert:** EventBridge runs `SchedulerFunction` every 30 minutes in the evening (`cron(0/30 11-16 * * ? *)`) to notify on `HIGH` or `CRITICAL` risk changes (with a 5-minute cooldown), or farmers can trigger a simulated cold wave via `POST /farms/{id}/simulate`.

## Unique Features

- **Valley score (`valleyPenalty`):** Compares farm elevation against 8 surrounding ~1 km points and subtracts up to `2.0 °C` (`1 °C` per `10 m` lower) on calm, clear hours.
- **Risk window (`from` / `to`):** Reports the contiguous ISO timestamp span where adjusted temperature stays at or below the crop's moderate limit (`null` when `LOW`).
- **"Why this alert?" (`reasons`):** Lists the coldest hour and temperature, calm/clear radiation-frost conditions, and any low-lying penalty applied.
- **Past-night replay (`replay()`):** Re-runs the risk rules on recorded Open-Meteo archive weather for a chosen night (see [docs/replay_demo.json](docs/replay_demo.json) for Niphad on `2025-12-11`).
- **Language-matched voice:** Formats text alerts in English (`en`), Hindi (`hi`), and Marathi (`mr`), and synthesizes MP3 voice alerts via Amazon Polly (`en-IN` for English; `hi-IN` Hindi voice for Hindi and Marathi text).

## Architecture

![Frost Guard Architecture](docs/architecture.png)

| AWS Service (`ap-southeast-2`) | Role in Frost Guard |
| --- | --- |
| **AWS Amplify** | Hosts the React + Tailwind frontend (`frontend/amplify.yml`). |
| **Amazon Cognito** | User pool (`frost-guard-users`), email sign-in, and HTTP API JWT authorization. |
| **Amazon API Gateway** | HTTP API (`FrostGuardApi`) exposing `/farms`, `/farms/{id}/risk`, `/farms/{id}/alerts`, and `/farms/{id}/simulate`. |
| **AWS Lambda** | Python 3.12 functions (`frost-guard-farms`, `frost-guard-risk`, `frost-guard-alerts`, `frost-guard-scheduler`). |
| **Amazon DynamoDB** | `FrostGuard-Farms`, `FrostGuard-Alerts`, and `FrostGuard-WeatherCache` (30-minute TTL). |
| **Amazon EventBridge** | Triggers `SchedulerFunction` every 30 minutes (`cron(0/30 11-16 * * ? *)`). |
| **Amazon SES** | Primary alert channel: sends email with `frost-alert.mp3` attached and triggers one-time email verification on farm creation. |
| **Amazon SNS** | Optional email notification topic (`frost-guard-alerts`) with per-email filter policies. |
| **Amazon Polly** | Synthesizes MP3 voice alerts using neural voice `Kajal` (`en-IN` / `hi-IN`). |
| **Amazon S3** | Stores generated MP3 audio (`audio/{farmId}/{hash}.mp3`) and serves 1-hour presigned URLs for alert history. |
| **Amazon CloudWatch** | Structured JSON Lambda logs (`INFO` level) without PII or presigned links. |
| **AWS SAM** | Infrastructure as code and deployment (`backend/template.yaml`, `backend/samconfig.toml`). |
| **AWS Budgets** | Monthly `$5 USD` cost budget (`backend/iam/budget.json`). |

## Alerts

- **Channels (`ALERT_CHANNEL`):**
  - **`ses` (primary):** Sends a raw MIME email via Amazon SES (`alerts.sender.send_ses`) with `frost-alert.mp3` attached and no audio link in the email body.
  - **`email` (optional):** Publishes via Amazon SNS (`alerts.sender.send_email`) with per-email `FilterPolicy` routing and a 1-hour presigned S3 audio link in the body (farmers confirm one SNS subscription email first).
  - **`mock`:** Logs at `INFO` without sending externally (cannot be combined with other channels). Non-simulated `LOW` risk alerts are skipped across all channels; comma-separated channels (e.g. `ses,email`) are supported, and duplicate alerts are prevented in `backend/` via a 5-minute per-farm cooldown and scheduler risk-level-change checks.
- **Voice languages:** Text templates (`alerts/messages.py`) support English (`en`), Hindi (`hi`), and Marathi (`mr`, defaulting to `en`). Spoken MP3 audio (`alerts.voice` via Amazon Polly `Kajal`, `neural` engine) uses `en-IN` for English farms and `hi-IN` for both Hindi and Marathi farms (Polly has no Marathi voice). MP3 files are stored in S3 (`audio/{farmId}/{hash}.mp3`) and served in dashboard alert history via fresh 1-hour (`3600` s) presigned GET URLs.
- **SES sandbox:** Because the AWS project (`ap-southeast-2`) is in the Amazon SES sandbox, emails deliver only to verified addresses (`SENDER_EMAIL` and each recipient). Creating a farm with `"ses"` active calls `ensure_ses_identity` (`CreateEmailIdentity`) so the farmer receives an AWS verification link (valid for 24 hours) to click once before alerts can arrive.
- **SMS status:** Direct-to-phone transactional SMS (`alerts.sender.send_sms` via Amazon SNS) is implemented and unit-tested in `alerts/`, but cannot be delivered in this AWS project, so `"sms"` stays off in deployment.

## Screenshots

### Home
![Home](docs/screenshots/01-home.png)

### Farm Registration Map
![Register Farm Map](docs/screenshots/02-register-map.png)

### Dashboard & Valley Score
![Dashboard and Valley Score](docs/screenshots/03-dashboard-valley-score.png)

### Simulated Frost Alert
![Test Frost Alert](docs/screenshots/04-test-frost-alert.png)

### Alert History
![Alert History](docs/screenshots/05-alert-history.png)

### Mobile View
![Mobile View](docs/screenshots/06-mobile-view.png)

## Risk Bands and Advice Sources

| Crop | Moderate | High | Critical | Advice Source |
| --- | --- | --- | --- | --- |
| `grape` | `<= 12 °C` | `<= 8 °C` | `<= 4 °C` | ICAR-NRC Grapes advisory (with irrigation/stage rules) |
| `tomato` | `<= 10 °C` | `<= 4 °C` | `<= 2 °C` | Provisional (see [docs/ADVICE_REVIEW.md](docs/ADVICE_REVIEW.md)) |
| `onion` | `<= 6 °C` | `<= 4 °C` | `<= 2 °C` | Provisional (see [docs/ADVICE_REVIEW.md](docs/ADVICE_REVIEW.md)) |

## API Endpoints and Result Format

All routes require `Authorization: Bearer <Cognito IdToken>`:

- `POST /farms` — Create a farm (`{name, phone, email, lat, lon, crop, stage, irrigation, language}`) -> `{farmId, emailVerification}` (`201`)
- `GET /farms` — List the authenticated user's farms (`200`)
- `GET /farms/{id}/risk` — Run `assess()` for the farm (`200`, returns `RESULT`)
- `GET /farms/{id}/alerts` — List sent alerts with fresh 1-hour presigned `audioUrl` (`[{time, risk, message, audioUrl}]`, `200`)
- `POST /farms/{id}/simulate` — Run `assess(farm, simulate=True)` and dispatch an alert (`200`, or `429` during 5-minute cooldown)

`RESULT` fields (see [docs/sample_result.json](docs/sample_result.json) and [docs/INTEGRATION.md](docs/INTEGRATION.md)):
`farmId`, `crop`, `stage`, `risk`, `minTemp`, `from`, `to`, `reasons`, `advice`, `simulated`, `valleyPenalty`, `bands`, `hourly` (`[{time, temp, humidity, dewPoint, wind}]`).

## Run Locally

### Environment Variable Names
- **Backend & Alerts:** `FARMS_TABLE`, `ALERTS_TABLE`, `WEATHER_CACHE_TABLE`, `AUDIO_BUCKET`, `ALERT_CHANNEL`, `AUDIO_MODE`, `ALERT_TOPIC_ARN`, `SENDER_EMAIL`
- **Frontend:** `VITE_API_BASE_URL`, `VITE_AWS_REGION`, `VITE_COGNITO_USER_POOL_ID`, `VITE_COGNITO_USER_POOL_CLIENT_ID`

### Build and Deploy Backend (`backend/`)
```powershell
cd backend
.\build.ps1
sam deploy --profile sunrise
```

### Run Tests
```powershell
cd engine && python -m unittest -v
cd ../backend && python -m unittest discover -s tests -v
cd ../alerts && pytest
```

### Build Frontend (`frontend/`)
```powershell
cd frontend
npm ci
npm run build
```

## Limits and Future Work

### Limits
- **Provisional estimates:** Temperature bands and non-grape advice are provisional estimates and have not been validated on real farms; weather and elevation data come from Open-Meteo models/grids rather than on-farm sensors.
- **SES sandbox:** Delivers emails only to verified email addresses (farmers verify their email once), and alert emails may land in spam.
- **SMS unavailable:** `send_sms` is built in `alerts/sender.py`, but SMS cannot be delivered in this AWS project.
- **Marathi voice:** Amazon Polly has no Marathi voice, so Marathi text uses the `hi-IN` Hindi voice (`Kajal`).
- **Simulated vs. recorded demos:** `simulate=True` ([docs/sample_result.json](docs/sample_result.json)) injects a synthetic `2.0 °C` cold wave (`03:00–06:00`); `replay()` ([docs/replay_demo.json](docs/replay_demo.json)) uses recorded weather, not a past forecast or confirmed crop damage.

### Future Work
- Verified domain with Amazon SES production access
- Google sign-in via Cognito
- SMS alert delivery

## Data Credits

- **Open-Meteo** — 48-hour forecast, archive weather, and elevation APIs
- **OpenStreetMap** — map tiles
- **Leaflet** — interactive farm-location map picker

## Team and Contributions

- **M1 `[NAME]`:** frontend, login, Amplify hosting, project report
- **M2 `[NAME]`:** backend, AWS stack, security, scheduler, video
- **M3 `[NAME]`:** team lead, risk engine, tests, docs, integration, submission
- **M4 `[NAME]`:** alerts (SES email with voice attachment, language voice, automatic email verification, alert history), backend hardening and live AWS testing

*A judge demo login is provided in the hackathon submission form.*
