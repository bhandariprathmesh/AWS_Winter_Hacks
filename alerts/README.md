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
| `ALERT_CHANNEL` | `"mock"`, `"email"`, `"ses"`, `"sms"` (or comma-separated like `"ses,sms"`) | `"mock"` | `"mock"` cannot be combined; empty/unknown raises `ValueError` |
| `AUDIO_MODE` | `"mock"`, `"aws"` | `"mock"` | Any other value raises `ValueError` |
| `ALERT_TOPIC_ARN` | SNS topic ARN | — | Required (non-empty) when `"email"` is selected |
| `SENDER_EMAIL` | Verified SES email | — | Required (non-empty, with `@`) when `"ses"` is selected |
| `AUDIO_BUCKET` | S3 bucket name | — | Required (non-empty) when `AUDIO_MODE="aws"` |

AWS clients in `sender.py` and `voice.py` use the configured Lambda/AWS CLI region (for example `ap-southeast-2`).

## 3. IAM Permissions (Least Privilege)

- `sns:Publish` and `sns:Subscribe` on `ALERT_TOPIC_ARN` (or `sns:Publish` on `Resource: "*"` when `"sms"` direct-to-phone publishing is enabled)
- `ses:SendEmail` and `ses:SendRawEmail` on the verified SES identity (`SENDER_EMAIL`)
- `ses:CreateEmailIdentity` on `arn:aws:ses:<region>:<account>:identity/*`
- `polly:SynthesizeSpeech` on `*`
- `s3:PutObject` and `s3:GetObject` on `arn:aws:s3:::<AUDIO_BUCKET>/audio/*` (`s3:GetObject` serves both presigned links and SES MP3 downloads)

## 4. Backend Integration Notes

- `"email"`/`"ses"` require `farm["email"]` and `"sms"` requires `farm["phone"]` (except for skipped `LOW` alerts). In `"email"` mode, call `alerts.sender.subscribe_email(email)` when registering/updating a farm so its SNS filter policy matches `MessageAttributes["email"]`; in `"ses"` mode, call `alerts.sender.ensure_ses_identity(email)` to trigger SES email verification.
- `notify()` raises `alerts.sender.AlertSendError` only if all selected send channels fail; do not record that alert as sent.
- Store `alerts.voice.audio_key(result, farm)` in the `Alerts` table only when `out["audioUrl"]` is non-empty, and call `alerts.voice.get_audio_url(key)` on each listing to refresh the presigned URL.
- Bundle the `alerts/` directory in the Lambda deployment package.
- Set the Lambda log level to `INFO` so `"sent"` and `"skipped"` logs appear in CloudWatch.

### Voice Languages (`voice.py`)

| Farm language | Polly audio language | Polly `LanguageCode` | Voice |
| --- | --- | --- | --- |
| `en` | English | `en-IN` | `Kajal` (`neural`) |
| `hi` | Hindi | `hi-IN` | `Kajal` (`neural`) |
| `mr` | Hindi (no Polly Marathi voice) | `hi-IN` | `Kajal` (`neural`) |

## 5. Limits

- SNS SMS sandbox sends only to verified phone numbers (maximum 10) and has a $1 default monthly spend limit.
- Hindi and Marathi SMS messages use UCS-2 encoding at 70 characters per segment (with 67 characters per concatenated segment).
- Subscribers must confirm their SNS email subscription before alerts are delivered in `"email"` mode (routed per email via SNS `FilterPolicy`).
- SES sandbox sends only to verified addresses, and in `"ses"` mode the farmer does not need an SNS subscription, though the farmer must click the AWS verification link once while the account is in the SES sandbox.
- Presigned audio links expire in 1 hour (`3600` seconds).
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
    SNS --> SMS["SMS"]
    Notify --> SES["SES (Email + MP3)"]

    Lambda --> CW["CloudWatch Logs"]
```
