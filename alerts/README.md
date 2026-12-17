# Frost Guard Alerts

## 1. Use

Call `notify(farm, result)` from `alerts.notify`. It returns `{"message": str, "audioUrl": str}` (`audioUrl` is `""` when audio is skipped, in mock mode, or if audio generation fails).

```python
from alerts.mock_data import MOCK_FARM, MOCK_RESULT
from alerts.notify import notify

out = notify(MOCK_FARM, MOCK_RESULT)
# {"message": "Frost Guard: HIGH cold risk for your grape. ...", "audioUrl": ""}
```

## 2. Environment Variables

| Variable | Allowed values | Default | Notes |
| --- | --- | --- | --- |
| `ALERT_CHANNEL` | `"mock"`, `"email"` | `"mock"` | Any other value raises `ValueError` |
| `AUDIO_MODE` | `"mock"`, `"aws"` | `"mock"` | Any other value raises `ValueError` |
| `ALERT_TOPIC_ARN` | SNS topic ARN | — | Required (non-empty) when `ALERT_CHANNEL="email"` |
| `AUDIO_BUCKET` | S3 bucket name | — | Required (non-empty) when `AUDIO_MODE="aws"` |

AWS clients in `sender.py` and `voice.py` target region `ap-southeast-2`.

## 3. IAM Permissions (Least Privilege)

- `sns:Publish` and `sns:Subscribe` on the `ALERT_TOPIC_ARN` topic ARN
- `polly:SynthesizeSpeech` on `*`
- `s3:PutObject` and `s3:GetObject` on `arn:aws:s3:::<AUDIO_BUCKET>/audio/*`

## 4. Backend Integration Notes

- In `"email"` mode, `farm["email"]` is required (except for skipped `LOW` alerts); call `alerts.sender.subscribe_email(email)` when registering/updating a farm so its SNS filter policy matches `MessageAttributes["email"]`.
- `notify()` raises `alerts.sender.AlertSendError` if SNS publish fails; do not record that alert as sent.
- Store `alerts.voice.audio_key(result)` in the `Alerts` table only when `out["audioUrl"]` is non-empty, and call `alerts.voice.get_audio_url(key)` on each listing to refresh the presigned URL.
- Bundle the `alerts/` directory in the Lambda deployment package.
- Set the Lambda log level to `INFO` so `"sent"` and `"skipped"` logs appear in CloudWatch.

## 5. Limits

- Subscribers must confirm their SNS email subscription before alerts are delivered (routed per email via SNS `FilterPolicy`).
- Presigned audio links expire in 1 hour (`3600` seconds).
- SMS delivery is not built yet.
- Duplicate suppression/deduplication is not handled in `alerts/`.
- Nothing is tested against real AWS yet (unit tests use fake clients without `boto3` or credentials).

## 6. Architecture (Planned Design)

```mermaid
flowchart LR
    Amplify["Amplify (React)"] --> Cognito["Cognito (Login)"]
    Amplify --> APIGW["API Gateway"]
    APIGW --> Lambda["Lambda"]
    Lambda --> DynamoDB["DynamoDB"]

    EB["EventBridge (every 30 min)"] --> Lambda
    Lambda --> OpenMeteo["Open-Meteo"]
    OpenMeteo --> Engine["Risk Engine"]
    Engine --> Notify["notify()"]

    Notify --> Polly["Polly (hi-IN)"]
    Polly --> S3["S3 (MP3)"]
    Notify --> SNS["SNS"]
    SNS --> Email["Email"]
    SNS -.->|later| SMS["SMS"]

    Lambda --> CW["CloudWatch Logs"]
```
