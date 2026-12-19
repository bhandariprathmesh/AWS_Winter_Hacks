# Frost Guard Alerts

## 1. Use & Channels

Call `notify(farm, result)` from `alerts.notify`. It returns `{"message": str, "audioUrl": str}` (`audioUrl` is `""` on skipped `LOW` alerts, in `mock` audio mode, or if audio generation fails; in `aws` audio mode it is a 1-hour presigned S3 GET URL).

```python
from alerts.mock_data import MOCK_FARM, MOCK_RESULT
from alerts.notify import notify

out = notify(MOCK_FARM, MOCK_RESULT)
# {"message": "Frost Guard: HIGH cold risk for your grape. ...", "audioUrl": ""}
```

- **Primary channel (`"ses"`):** Sends a raw MIME email via Amazon SES (`send_ses`) with `frost-alert.mp3` attached and **no audio link** in the email body.
- **Optional channel (`"email"`):** Publishes via Amazon SNS (`send_email`) with per-email `FilterPolicy` routing and the 1-hour audio link in the body.
- **SMS (`"sms"`):** Implemented in `send_sms` via SNS direct-to-phone, but the hackathon AWS project cannot deliver SMS, so it stays off.
- **Text & Voice Languages:** Text messages (`build_message`) exist in English (`en`), Hindi (`hi`), and Marathi (`mr`, fallback `en`). Spoken audio (`build_speech`, `voice.py`) uses Polly `Kajal` (`neural`) — `en-IN` for English farmers, `hi-IN` for Hindi farmers, and `hi-IN` for Marathi farmers (Polly has no Marathi voice).

## 2. Key Functions

- `notify(farm, result)` (`alerts.notify`): Validates config/inputs, skips non-simulated `LOW` alerts, generates MP3 audio once if `AUDIO_MODE="aws"`, dispatches selected channels, logs without PII/links, and raises `AlertSendError` only if all selected send channels fail.
- `audio_key(result, farm=None)` (`alerts.voice`): Returns `"audio/{farmId}/{sha256[:16]}.mp3"` using `speech_language(farm)` (`"en"` or `"hi"`).
- `get_audio_url(key, s3=None)` (`alerts.voice`): Returns a fresh 3600s S3 presigned GET URL (`s3v4`, virtual-hosted style).
- `subscribe_email(email, sns=None)` (`alerts.sender`): Subscribes a normalized email to `ALERT_TOPIC_ARN` with a per-email SNS `FilterPolicy`.
- `ensure_ses_identity(email, ses=None)` (`alerts.sender`): Calls SESv2 `create_email_identity` to request email verification when a farm is created (`"created"` or `"exists"`); the farmer must click the AWS verification link once while the account is in the SES sandbox.

## 3. Environment Variables

| Variable | Allowed values | Default | Notes |
| --- | --- | --- | --- |
| `ALERT_CHANNEL` | `"mock"`, `"email"`, `"ses"`, `"sms"` (or comma-separated like `"ses,email"`) | `"mock"` | `"mock"` cannot be combined; empty/unknown raises `ValueError` |
| `AUDIO_MODE` | `"mock"`, `"aws"` | `"mock"` | Any other value raises `ValueError` |
| `AUDIO_BUCKET` | S3 bucket name | — | Required when `AUDIO_MODE="aws"` or calling `get_audio_url` |
| `ALERT_TOPIC_ARN` | SNS topic ARN | — | Required when `"email"` is selected or calling `subscribe_email` |
| `SENDER_EMAIL` | Verified SES sender email | — | Required (non-empty, with `@`) when `"ses"` is selected |

No AWS region is hardcoded in `alerts/`; `boto3` clients use the configured Lambda/AWS CLI region (`ap-southeast-2`).

## 4. IAM Permissions (Least Privilege)

- `polly:SynthesizeSpeech` on `*`
- `ses:SendEmail` and `ses:SendRawEmail` on `*` (or verified SES identity)
- `ses:CreateEmailIdentity` on `arn:aws:ses:<region>:<account>:identity/*`
- `sns:Publish` and `sns:Subscribe` on `ALERT_TOPIC_ARN`
- `s3:PutObject` and `s3:GetObject` on `arn:aws:s3:::<AUDIO_BUCKET>/audio/*`
- Amazon Translate is not used.

## 5. Limits & Testing

- **SES sandbox:** Sends only to verified addresses; AWS verification links expire after 24 hours.
- **SNS email:** Subscribers must confirm one SNS subscription email before receiving `"email"` alerts.
- **Audio links:** History page links are generated fresh on every `GET` request via `get_audio_url(key)` and expire after 1 hour (`3600` seconds).
- **SMS & duplicates:** SMS cannot be delivered in this AWS project (stays off). Duplicate alerts are prevented by the backend (5-minute cooldown per farm, and the scheduler alerts only when the risk level changes), not inside `alerts/`.
- **Tested:** Verified with fake-client unit tests (`alerts/tests/`) and against real AWS (`ap-southeast-2`) from a laptop and live in the deployed Lambdas (Polly, S3, SES with MP3 attachment, SNS email) in English and Hindi.

## 6. Architecture (`ap-southeast-2`)

```mermaid
flowchart LR
    React["React App"] --> APIGW["API Gateway (Cognito)"]
    APIGW --> Lambda["Lambda"]
    Lambda --> DynamoDB["DynamoDB"]

    EB["EventBridge (30 min, evenings)"] --> Lambda
    Lambda --> OpenMeteo["Open-Meteo"]
    OpenMeteo --> Engine["Risk Engine"]
    Engine --> Notify["notify()"]

    Notify --> Polly["Polly (en-IN / hi-IN)"]
    Polly --> S3["S3 (MP3)"]
    S3 --> SES["SES"]
    Notify --> SES
    SES --> SESEmail["Farmer Email (MP3 attached)"]

    Notify -.->|optional| SNS["SNS"]
    SNS -.->|optional| SNSEmail["SNS Email (link)"]
    SNS -.->|optional / off| SMS["SMS"]

    Lambda --> CW["CloudWatch Logs"]
```
