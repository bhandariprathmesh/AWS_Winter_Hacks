# Frost Guard Backend (`backend/`)

AWS SAM backend for Frost Guard in region `ap-southeast-2` (Sunrise Sprint Free Plan project).

## Step 1: Team Access & Budget Alert

Static IAM access keys are blocked by the project SCP. Teammates are invited via `settings.aws.com/projects` and sign in with temporary credentials:

```powershell
aws login --region ap-southeast-2 --profile sunrise
```

Optional $5 USD monthly budget alert (replace `<ACCOUNT_ID>` and `<ALERT_EMAIL>`):

```powershell
aws budgets create-budget `
  --account-id <ACCOUNT_ID> `
  --budget file://iam/budget.json `
  --notifications-with-subscribers '[{"Notification":{"NotificationType":"ACTUAL","ComparisonOperator":"GREATER_THAN","Threshold":80,"ThresholdType":"PERCENTAGE"},"Subscribers":[{"SubscriptionType":"EMAIL","Address":"<ALERT_EMAIL>"}]}]' `
  --profile sunrise
```

Reference least-privilege policies are kept in [iam/](iam/) (`m4-alerts-policy.json` scoped to `ap-southeast-2`).

## Build & Deploy (SAM)

```powershell
cd backend
.\build.ps1
sam deploy --profile sunrise
```

## Local Tests

```powershell
cd backend
python3.13 -m unittest discover -s tests -v
```

## Endpoint & CloudWatch Log Checks (after `sam deploy`)

Share `ApiUrl`, `UserPoolId`, and `UserPoolClientId` from `sam deploy` outputs with M1:

```powershell
# Get a Cognito IdToken for testing
aws cognito-idp sign-up --client-id <USER_POOL_CLIENT_ID> --username <EMAIL> --password <PASSWORD> --region ap-southeast-2 --profile sunrise
aws cognito-idp admin-confirm-sign-up --user-pool-id <USER_POOL_ID> --username <EMAIL> --region ap-southeast-2 --profile sunrise
$TOKEN = aws cognito-idp initiate-auth --client-id <USER_POOL_CLIENT_ID> --auth-flow USER_PASSWORD_AUTH --auth-parameters USERNAME=<EMAIL>,PASSWORD=<PASSWORD> --query "AuthenticationResult.IdToken" --output text --region ap-southeast-2 --profile sunrise

# Test endpoints
curl.exe -X POST "<API_URL>/farms" -H "Authorization: Bearer $TOKEN" -H "Content-Type: application/json" -d '{\"name\":\"Test Farm\",\"phone\":\"+910000000000\",\"lat\":19.99,\"lon\":73.78,\"crop\":\"grape\",\"stage\":\"berry\",\"irrigation\":\"drip\",\"language\":\"mr\"}'
curl.exe "<API_URL>/farms" -H "Authorization: Bearer $TOKEN"
curl.exe "<API_URL>/farms/<FARM_ID>/risk" -H "Authorization: Bearer $TOKEN"
curl.exe -X POST "<API_URL>/farms/<FARM_ID>/simulate" -H "Authorization: Bearer $TOKEN"
curl.exe "<API_URL>/farms/<FARM_ID>/alerts" -H "Authorization: Bearer $TOKEN"

# Check CloudWatch logs
sam logs -n FarmsFunction --stack-name frost-guard --region ap-southeast-2 --tail --profile sunrise
sam logs -n RiskFunction --stack-name frost-guard --region ap-southeast-2 --tail --profile sunrise
sam logs -n AlertsFunction --stack-name frost-guard --region ap-southeast-2 --tail --profile sunrise
sam logs -n SchedulerFunction --stack-name frost-guard --region ap-southeast-2 --tail --profile sunrise
```
