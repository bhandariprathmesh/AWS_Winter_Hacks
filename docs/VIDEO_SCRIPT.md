# Frost Guard — Demo Video Script (Target: ~2 min 30 sec, Max: 3 min)

## 0:00 – 0:25 | Hook & Problem
- **Visual:** Title slide ("Frost Guard — Evening-Before Farm Cold Risk Alerts") + map showing Nashik/Niphad grape, onion, and tomato belt.
- **Narration:** "On clear, calm winter nights, temperature drops hit low-lying farms harder than district forecasts show. Farmers often find out too late. Frost Guard warns each farmer the evening before—for their own farm—when cold risk will hit and what to do."

## 0:25 – 1:05 | Live Forecast & "Why This Alert?"
- **Visual:** Show farm input (`crop: grape`, `stage: berry`, `irrigation: drip`, `lat: 19.88`, `lon: 74.48`) and run `python risk.py` (or show the risk dashboard).
- **Narration:** "When we assess a farm, the Python 3.12 engine pulls 48-hour hourly weather and a 9-point elevation grid around the farm from Open-Meteo. On calm, clear nights, lower-lying farms get up to a 2 °C valley penalty. The output gives a clear risk level, the exact risk window, plain-language reasons—'Why this alert?'—and crop-specific advice."

## 1:05 – 1:45 | Simulated Cold Wave Demo (`simulate=True`)
- **Visual:** Show `docs/sample_result.json` (or trigger `POST /farms/{id}/simulate` *(planned)* / `assess(..., simulate=True)`). Highlight `"simulated": true`, `"risk": "CRITICAL"`, `"minTemp": 2.0`, `"from": "2026-12-18T03:00"`, `"to": "2026-12-18T06:00"`, and `"advice"`.
- **Narration:** "Because today's live forecast is mild, we trigger a **simulated** cold wave using `simulate=True`. This injects a synthetic 2 °C cold snap between 3 AM and 6 AM so we can test the CRITICAL alert path—showing the irrigation, mulching, and bunch-cover actions, plus the planned Hindi Polly voice and Marathi SMS alert flow via SNS and S3."

## 1:45 – 2:20 | Past-Night Replay (`docs/replay_demo.json`)
- **Visual:** Show `engine/find_cold_nights.py` output for Niphad (`2025-11-01` to `2026-02-28`) and open `docs/replay_demo.json` (`2025-12-11`, `minTemp: 10.6`, `risk: "MODERATE"`, `05:00`–`07:00`). Point out the `"label"` field.
- **Narration:** "To sanity-check the engine against winter weather, we ran `replay()` across 120 nights near Niphad using Open-Meteo **recorded weather**—not a past forecast and not confirmed crop damage. On December 11, 2025, recorded temperatures dipped to 10.6 °C between 5 AM and 7 AM, triggering a MODERATE advisory."

## 2:20 – 2:40 | AWS Architecture & Closing
- **Visual:** Architecture diagram showing `Amplify -> Cognito -> API Gateway -> Lambda (Python 3.12) + DynamoDB`, `EventBridge (30 min)`, `Open-Meteo`, and `Translate / Polly / S3 / SNS`.
- **Narration:** "Frost Guard's risk engine and tests are running today, with the serverless AWS pipeline in `ap-south-1` designed for automated evening warnings. Temperature bands remain provisional estimates until calibrated with field feedback. Thank you."
