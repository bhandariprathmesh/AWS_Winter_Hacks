# Frost Guard Backend (`backend/`)

AWS SAM backend for Frost Guard in region `ap-south-1`.

## Step 1: IAM Users (Least Privilege) & Budget Alert

Run these commands once from an AWS admin session (do not commit credentials or emails):

```powershell
# 1. Create M2 (backend/SAM) user and attach deploy policy
aws iam create-user --user-name frostguard-m2
aws iam put-user-policy --user-name frostguard-m2 --policy-name FrostGuardM2Deploy --policy-document file://iam/m2-deploy-policy.json

# 2. Create M4 (alerts) user and attach alerts-only policy
aws iam create-user --user-name frostguard-m4
aws iam put-user-policy --user-name frostguard-m4 --policy-name FrostGuardM4Alerts --policy-document file://iam/m4-alerts-policy.json

# 3. Create $5 USD monthly budget alert (replace <ACCOUNT_ID> and <ALERT_EMAIL>)
aws budgets create-budget `
  --account-id <ACCOUNT_ID> `
  --budget file://iam/budget.json `
  --notifications-with-subscribers '[{"Notification":{"NotificationType":"ACTUAL","ComparisonOperator":"GREATER_THAN","Threshold":80,"ThresholdType":"PERCENTAGE"},"Subscribers":[{"SubscriptionType":"EMAIL","Address":"<ALERT_EMAIL>"}]}]'
```

## Build & Deploy (SAM)

```powershell
cd backend
sam build
sam deploy --guided --region ap-south-1 --stack-name frost-guard
```

## Local Tests

```powershell
cd backend
python3.13 -m unittest discover -s tests -v
```

## Endpoint & CloudWatch Log Checks (after `sam deploy`)

Get `ApiUrl`, `UserPoolId`, `UserPoolClientId` from `sam deploy` outputs (share `ApiUrl` with M1 early):

```powershell
# Get a Cognito IdToken for testing
aws cognito-idp sign-up --client-id <USER_POOL_CLIENT_ID> --username <EMAIL> --password <PASSWORD> --region ap-south-1
aws cognito-idp admin-confirm-sign-up --user-pool-id <USER_POOL_ID> --username <EMAIL> --region ap-south-1
$TOKEN = aws cognito-idp initiate-auth --client-id <USER_POOL_CLIENT_ID> --auth-flow USER_PASSWORD_AUTH --auth-parameters USERNAME=<EMAIL>,PASSWORD=<PASSWORD> --query "AuthenticationResult.IdToken" --output text --region ap-south-1

# Test endpoints
curl.exe -X POST "<API_URL>/farms" -H "Authorization: Bearer $TOKEN" -H "Content-Type: application/json" -d '{\"name\":\"Test Farm\",\"phone\":\"+910000000000\",\"lat\":19.99,\"lon\":73.78,\"crop\":\"grape\",\"stage\":\"berry\",\"irrigation\":\"drip\",\"language\":\"mr\"}'
curl.exe "<API_URL>/farms" -H "Authorization: Bearer $TOKEN"
curl.exe "<API_URL>/farms/<FARM_ID>/risk" -H "Authorization: Bearer $TOKEN"
curl.exe -X POST "<API_URL>/farms/<FARM_ID>/simulate" -H "Authorization: Bearer $TOKEN"
curl.exe "<API_URL>/farms/<FARM_ID>/alerts" -H "Authorization: Bearer $TOKEN"

# Check CloudWatch logs
sam logs -n FarmsFunction --stack-name frost-guard --region ap-south-1 --tail
sam logs -n RiskFunction --stack-name frost-guard --region ap-south-1 --tail
sam logs -n AlertsFunction --stack-name frost-guard --region ap-south-1 --tail
sam logs -n SchedulerFunction --stack-name frost-guard --region ap-south-1 --tail
```
