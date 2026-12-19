# Frost Guard — Project Report

- **Project:** Frost Guard
- **Event:** AWS Winter Hacks (17–20 Dec 2026)
- **AWS Region:** `ap-southeast-2`
- **Primary Alert Channel:** Amazon SES (email with Polly MP3 voice attachment)
- **Live Site:** https://aws-winter-hacks-6a5tjv.amplify.app
- **Repository Commit Tested:** `0c42ebb` (`main`)

---

## 1. Executive Summary

Frost Guard is a farm-specific, evening-before cold and frost risk warning system built for **grape, onion, and tomato farmers in Maharashtra**. District-level weather forecasts often miss localized radiation frost and cold-air pooling in low-lying pockets. Frost Guard combines 48-hour hourly forecasts and a 9-point (~1 km) elevation grid from Open-Meteo with crop-stage rules, terrain cooling penalties, `"Why this alert?"` explanations, and localized text/voice alerts delivered via **Amazon SES** and stored for playback in the web dashboard.

---

## 2. Problem & End-to-End Flow

1. **Register farm (`POST /farms`):** Authenticated farmers register a plot with crop, growth stage, irrigation method, alert language (`mr`, `hi`, `en`), and exact map coordinates via an interactive Leaflet + OpenStreetMap picker. On farm creation, SES triggers a one-time email verification request (`ensure_ses_identity`).
2. **Forecast & cache (`engine/risk.py`):** Fetches a 48-hour hourly forecast and surrounding elevation grid from Open-Meteo, cached for 30 minutes in DynamoDB (`FrostGuard-WeatherCache`).
3. **Risk & valley score:** Classifies hourly risk as `LOW`, `MODERATE`, `HIGH`, or `CRITICAL` and subtracts a calm, clear terrain cooling penalty (`valleyPenalty`, `0.0–2.0 °C`; `1 °C` per `10 m` lower than surrounding points when `wind < 8 km/h` and `cloud < 30%`).
4. **Actionable advice:** Returns the contiguous risk window (`from` / `to`), `"Why this alert?"` reasons, and crop-stage/irrigation actions.
5. **Evening scheduler & simulation:** EventBridge triggers `SchedulerFunction` every 30 minutes in the evening (`cron(0/30 11-16 * * ? *)`) to notify only on `HIGH` or `CRITICAL` risk changes (5-minute per-farm cooldown). Farmers can also trigger a practice cold wave with **Test Frost Alert** (`POST /farms/{id}/simulate`).

---

## 3. Unique Features

- **Valley score (`valleyPenalty`):** Compares farm elevation against 8 surrounding ~1 km grid points to quantify cold-air pooling on calm, clear nights.
- **Risk window (`from` / `to`):** Pinpoints the exact contiguous time span below the crop's moderate temperature threshold (`null` when `LOW`).
- **"Why this alert?" (`reasons`):** Explains the coldest hour, temperature, calm/clear radiation-frost condition, and any terrain penalty applied.
- **Past-night replay (`replay()`):** Re-runs risk rules against recorded Open-Meteo archive weather (demonstrated in [replay_demo.json](replay_demo.json) for Niphad on `2025-12-11`, `MODERATE` risk, `10.6 °C`, `05:00–07:00`).
- **Language-matched alerts & voice:** Text warnings in English (`en`), Hindi (`hi`), and Marathi (`mr`); MP3 voice synthesized via Amazon Polly neural voice `Kajal` (`en-IN` for English; `hi-IN` Hindi voice for Hindi and Marathi text).

---

## 4. Architecture & AWS Services (`ap-southeast-2`)

| AWS Service | Role |
| --- | --- |
| **AWS Amplify Hosting** | Hosts the React + Vite + Tailwind frontend (`frontend/amplify.yml`, `amplify.jsonc`). |
| **Amazon Cognito** | User pool (`frost-guard-users`), email sign-in, and HTTP API JWT authorization. |
| **Amazon API Gateway** | HTTP API (`FrostGuardApi`) serving `/farms`, `/farms/{id}/risk`, `/farms/{id}/alerts`, and `/farms/{id}/simulate`. |
| **AWS Lambda (Python 3.12)** | `frost-guard-farms`, `frost-guard-risk`, `frost-guard-alerts`, and `frost-guard-scheduler`. |
| **Amazon DynamoDB** | `FrostGuard-Farms`, `FrostGuard-Alerts`, and `FrostGuard-WeatherCache` (30-minute TTL). |
| **Amazon EventBridge** | Schedules `SchedulerFunction` every 30 minutes (`cron(0/30 11-16 * * ? *)`). |
| **Amazon SES (Main Alert Channel)** | Sends raw MIME alert emails with `frost-alert.mp3` attached and triggers one-time identity verification on farm creation. |
| **Amazon Polly** | Generates MP3 voice alerts (`Kajal`, neural, `en-IN` / `hi-IN`). |
| **Amazon S3** | Stores audio at `audio/{farmId}/{hash}.mp3` and serves fresh 1-hour presigned GET links on alert-history requests. |
| **Amazon SNS** | Optional secondary email topic (`frost-guard-alerts`) with per-email filter policies. SMS is built in code (`send_sms`) but unavailable in this AWS project. |
| **Amazon CloudWatch & AWS Budgets** | Structured JSON Lambda logs (`INFO`, no PII or presigned links) and a `$5 USD` monthly budget configuration (`backend/iam/budget.json`). |
| **AWS SAM** | Infrastructure as code (`backend/template.yaml`, `backend/samconfig.toml`). |

---

## 5. Crop Risk Thresholds

| Crop | Moderate | High | Critical | Advice Basis |
| --- | --- | --- | --- | --- |
| `grape` | `<= 12 °C` | `<= 8 °C` | `<= 4 °C` | ICAR–NRC Grapes weekly advisory |
| `tomato` | `<= 10 °C` | `<= 4 °C` | `<= 2 °C` | Provisional (see [ADVICE_REVIEW.md](ADVICE_REVIEW.md)) |
| `onion` | `<= 6 °C` | `<= 4 °C` | `<= 2 °C` | Provisional (see [ADVICE_REVIEW.md](ADVICE_REVIEW.md)) |

---

## 6. Test Results

### 6.1 Automated Local Tests & Frontend Build

| Suite | Command | Result |
| --- | --- | --- |
| Risk engine | `python -m unittest discover -s engine -v` | **PASS** — 3/3 passed (`0.001s`) |
| Backend Lambdas | `python -m unittest discover -s backend/tests -v` | **PASS** — 13/13 passed (`0.047s`) |
| Alerts module | `pytest alerts/tests -v` | **PASS** — 269/269 passed (`1.25s`) |
| Frontend build | `npm.cmd --prefix frontend run build` | **PASS** — Vite production build succeeded (`3359` modules transformed) |

### 6.2 Live Site Verification (`https://aws-winter-hacks-6a5tjv.amplify.app`)

Tested on **19 Dec 2026** against the live Amplify deployment with an authenticated session (all personal identifiers omitted):

| Flow / Check | Observed Result | Errors |
| --- | --- | --- |
| **Home page (`/`) — signed out & signed in** | HTTP 200; title `Home \| Frost Guard`; hero, CTAs, and live `Tonight's Frost Outlook` card with sparkline render cleanly. Signed-out navigation to `/dashboard` redirects client-side to `/login`. | 0 console errors; 0 HTTP 4xx/5xx responses |
| **Register Farm (`/register`)** | Interactive Leaflet + OpenStreetMap picker loaded `6/6` tiles cleanly around Nashik/Niphad; quick-area presets include Trimbak demo valley and flat plots (`6ca8503`); SES one-time confirmation email hint is present; crop, stage, irrigation, and language selectors work. | 0 console errors; 0 failed requests |
| **Dashboard — live forecast (`/dashboard`)** | Connected to live backend (`Past-Night Replay` card correctly reports `Not available from live data` while the recorded `2025-12-11` Niphad demo renders separately). Live farm (Onion, `Nursery / Seedling`, `Drip Irrigation`, approx. `19.90, 74.49`): **Low Risk**, `minTemp 15.3 °C` (`2026-12-21 06:00`), current `21.9 °C`, humidity `51%`, dew point `11.4 °C`, **Valley Penalty `0.0 °C`**, `48` hourly entries, `1` reason, `1` advice step. | 0 console errors; 0 failed requests |
| **Test Frost Alert (`POST /farms/{id}/simulate`)** | Succeeded (no `429` cooldown error). Banner displayed `Practice Frost Alert Active — Showing a sample cold-night warning (not tonight's forecast).` Risk switched to **Critical Risk**, `minTemp 2 °C` (`2026-12-20 03:00`), risk window `03:00 am – 06:00 am`, `valleyPenalty 0.0 °C`, `2` reasons, `3` crop protection steps. | 0 console errors; 0 failed requests |
| **Alert History (`/alerts`)** | Loaded `1` warning card (`Critical Risk`, **Marathi (`मराठी`)**, timestamp `19 Dec, 10:59 am`, message showing `2.0°C` and `03:00-06:00`). Native `<audio controls>` player (`Voice Alert Audio`) rendered with `.mp3` source and 1-hour expiry note; `Recommended Crop Protection` displayed below. | 0 console errors; 0 failed requests |
| **Mobile view (`390x844`, `/dashboard`)** | Responsive header collapses into hamburger menu; brand, farm selector, `Test Frost Alert`, `+ Add Farm`, practice banner, and `Critical Risk` card all fit inside `374.67px <= 390px` with **no horizontal overflow**. | 0 console errors; 0 HTTP 4xx/5xx responses |

> **Observed minor UI notes:** (1) On `/dashboard`, the dark `Valley Penalty` card stretches vertically to match the height of the 48-hour `Hour-wise Risk Window` grid beside it. (2) When a signed-out user clicks `Dashboard` and is redirected to `/login`, the `Dashboard` navbar link stays highlighted. (3) During rapid SPA navigation, duplicate lazy image fetches occasionally log `net::ERR_ABORTED` (`status: 0`) with no visible failure or HTTP 4xx/5xx error.

### 6.3 Amplify Deployment Check

- The live site at `https://aws-winter-hacks-6a5tjv.amplify.app` serves features from the latest `origin/main` commit (`0c42ebb`), including the Trimbak valley/flat quick-area presets (`6ca8503`), the SES one-time email verification notice hint (`adafc0a`), and the cleaned-up green theme without legacy sidebar/modal components (`e28089f`).
- Direct AWS Amplify Console / CLI job-status inspection was not possible from this environment because neither the AWS CLI nor AWS credentials are configured locally; verify the green Amplify build badge directly in the AWS Amplify Console before final submission.

---

## 7. Screenshots (No Personal Data)

All screenshots were captured from the live Amplify deployment with snow disabled and personal account details redacted (`demo-farmer` placeholder in the navbar pill; empty form inputs on `/register`; no personal data on mobile).

### 1. Home (`/`)
![Home page with hero and live Tonight's Frost Outlook card](screenshots/01-home.png)

### 2. Register Farm with Interactive Map (`/register`)
![Register farm form with Leaflet OpenStreetMap picker](screenshots/02-register-map.png)

### 3. Dashboard with Valley Score (`/dashboard`)
![Dashboard showing Valley Penalty and 48-hour Hour-wise Risk Window](screenshots/03-dashboard-valley-score.png)

### 4. Test Frost Alert Simulation (`/dashboard`)
![Dashboard after clicking Test Frost Alert showing Critical Risk and practice banner](screenshots/04-test-frost-alert.png)

### 5. Alert History with Voice Player (`/alerts`)
![Alert history showing Marathi Critical Risk warning and Voice Alert Audio player](screenshots/05-alert-history.png)

### 6. Mobile View (`390x844`, `/dashboard`)
![Responsive mobile dashboard view without horizontal overflow](screenshots/06-mobile-view.png)

---

## 8. Limitations & Future Work

### Limitations
- **Provisional thresholds & non-grape advice:** Crop temperature bands and tomato/onion advice are provisional estimates not yet validated on real farms. Forecasts, replays, and elevations come from Open-Meteo models/grids rather than on-farm sensors.
- **SES sandbox:** Delivers email alerts only to verified email addresses (one-time verification required); emails may occasionally land in spam.
- **SMS unavailable:** `send_sms` exists in `alerts/sender.py`, but SMS cannot be delivered in this AWS project.
- **Marathi voice:** Amazon Polly does not offer a Marathi voice, so Marathi alerts use the `hi-IN` Hindi voice (`Kajal`).
- **Audio link expiry:** S3 presigned URLs expire after 1 hour (`3600` seconds) and regenerate fresh on alert-history refresh.
- **Simulated vs. recorded demos:** `simulate=True` injects a synthetic `2.0 °C` cold wave (`03:00–06:00`); `replay()` uses recorded archive weather, not a past forecast or confirmed crop damage.

### Future Work
- Verify a custom domain and request Amazon SES production access.
- Add Google sign-in via Amazon Cognito.
- Enable SMS alert delivery when supported by the AWS account.
- Validate thresholds and advisories with local Krishi Vigyan Kendra (KVK) field trials.
- Cap the `Hour-wise Risk Window` card height/scroll so the `Valley Penalty` factor badges remain visible above the fold.

---

## 9. Team & Contributions

- **M1:** Frontend, login, Amplify hosting, screenshots, project report
- **M2:** Backend, AWS stack, security, scheduler, demo video
- **M3:** Team lead, risk engine, tests, docs, integration, submission
- **M4:** Alerts (Amazon SES email with Polly MP3 attachment, language voice, automatic email verification, alert history), backend hardening and live AWS testing
