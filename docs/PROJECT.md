PROJECT: Frost Guard. Warns farmers the evening before, for their own farm,
when cold risk will hit and what to do.
HACKATHON: AWS Winter Hacks, 17-20 Dec 2026. Public repo, write-up, demo video
under 3 min. Deadline midnight IST 20 Dec; our target 8 PM. Judged on idea and
impact, AWS integration, design and usability, execution, demo video.
FLOW: add farm > forecast > risk > advice > alert. Crops: grape, onion, tomato.
UNIQUE: valley score, risk window, "Why this alert?", past-night replay,
Hindi voice, Marathi text.
STACK: React + Tailwind on Amplify, Cognito, API Gateway, Lambda Python 3.12
(SAM), DynamoDB, EventBridge (30 min), Open-Meteo, SNS, Polly, Translate, S3,
CloudWatch. Region ap-southeast-2. Alerts: email is the main alert channel
(SMS is optional if sandbox allows).

API
API URL and Cognito details live in backend/README.md, not in docs/.
POST /farms {name,phone,lat,lon,crop,stage,irrigation,language} -> {farmId}
GET /farms -> [farm]
GET /farms/{id}/risk -> RESULT
GET /farms/{id}/alerts -> [{time,risk,message,audioUrl}]
POST /farms/{id}/simulate -> RESULT, sends a real alert
RESULT: see docs/sample_result.json. Engine use: docs/INTEGRATION.md.
TABLES: Farms (key farmId). Alerts (keys farmId, time).
FUNCTIONS: assess(farm, simulate=False); notify(farm, result) ->
{message,audioUrl}

TASKS BY DAY (Thu 17 / Fri 18 / Sat 19 / Sun 20)
M1 frontend/: farm form, map, Amplify deploy / dashboard, graph, real API /
login, simulate button, audio player, mobile layout / fix bugs.
M2 backend/ + SAM: IAM users, budget alert, tables, farm API / risk API, cache
/ EventBridge, simulate API, deploy alerts, Cognito / fix bugs.
M3 engine/, docs/: engine, repo (engine done) / integration, verify advice /
replay demo, README, write-up / video, final submit.
M4 alerts/ + frontend/src/alerts/: SMS and email test, notify() / Hindi,
Marathi, Polly audio / alert history page, duplicate and failure tests /
architecture diagram, fix bugs.

CHECKPOINTS: Thu night: farm saves from website, test SMS arrives.
Fri night: full flow works. Sat night: features frozen.
TESTING: each tests own work daily; all test together Fri, Sat, Sun.
RULES: Work on your own branch (m1, m2, m4); merge to main only after tests.
Edit only your folders. No keys or phone numbers in Git. Tell the team before
changing API or RESULT. Use mock data until others are ready. Small steps.
