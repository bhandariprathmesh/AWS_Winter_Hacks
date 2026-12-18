# Frost Guard Frontend

React + Vite frontend for **Frost Guard** (AWS Winter Hacks 2026 — M1 Frontend Developer).

## Quick Start

```bash
cd frontend
npm install
cp .env.example .env
npm run dev
```

## Environment Variables & AWS Readiness

- `VITE_API_BASE_URL` — API Gateway + AWS Lambda base URL (without trailing slash). When unset or unreachable, the app automatically runs in clearly labelled Demo Mode.
- `VITE_AWS_REGION` — AWS region (default `ap-south-1`).
- `VITE_COGNITO_USER_POOL_ID` & `VITE_COGNITO_USER_POOL_CLIENT_ID` — Optional Amazon Cognito User Pool credentials for farmer authentication (`src/services/awsConfig.js`).
- `amplify.yml` — Ready for AWS Amplify Hosting deployment.

## Key Features

- **SaaS Layout & Navigation**: Persistent desktop sidebar, responsive mobile drawer, top status header, and AWS Cloud Integration Readiness modal (`@aws-amplify/ui-react` + `lucide-react`).
- **Landing Page (`/`)**: Hero overview, active farm snapshot preview, 5-step workflow, and supported crop frost thresholds (`Grape`, `Onion`, `Tomato`).
- **Farm Registration (`/register`)**: Accessible form (`name`, `phone`, `lat`, `lon`, `crop`, dynamic `stage`, `irrigation`, `language`) paired with an interactive Leaflet + OpenStreetMap picker.
- **Farmer Dashboard (`/dashboard`)**: Farm selector, loading skeletons, color-coded risk cards (`LOW`, `MODERATE`, `HIGH`, `CRITICAL`), simulated frost toggle (`POST /farms/{id}/simulate`), interactive Recharts overnight weather analytics (`ComposedChart` + shaded risk window + data table), `"Why this alert?"` + interactive action checklist, and clearly labelled demo previews for Valley Score, Hour-wise Risk Window, Past-Night Replay (with Play/Pause scrubber), and Marathi/Hindi voice preview.
- **Alerts Integration (`/alerts` & `/alerts/:farmId`)**: Reserved integration boundary (`src/pages/AlertsIntegrationPage.jsx`) and shared `getFarmAlerts(farmId)` helper (`src/services/api.js`) for M4 to mount the Alerts UI.

## Build Check

```bash
npm run build
```
