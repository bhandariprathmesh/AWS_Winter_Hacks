import json
import os
import sys
import types
import unittest
from unittest.mock import patch

REPO_ROOT = os.path.abspath(os.path.join(os.path.dirname(__file__), "..", ".."))
SRC_DIR = os.path.join(os.path.dirname(__file__), "..", "src")
for path in (SRC_DIR, REPO_ROOT):
    if path not in sys.path:
        sys.path.insert(0, path)

if "boto3" not in sys.modules:
    boto3_mod = types.ModuleType("boto3")
    boto3_mod.resource = lambda *a, **kw: None
    dyn_mod = types.ModuleType("boto3.dynamodb")
    cond_mod = types.ModuleType("boto3.dynamodb.conditions")
    cond_mod.Key = lambda name: types.SimpleNamespace(eq=lambda v: (name, v))
    sys.modules["boto3"] = boto3_mod
    sys.modules["boto3.dynamodb"] = dyn_mod
    sys.modules["boto3.dynamodb.conditions"] = cond_mod

import alerts.voice
from alerts.sender import AlertSendError
import alerts_api
import alerts_service


class FakeAlertsTable:
    def __init__(self):
        self.items = []

    def put_item(self, Item):
        self.items.append(Item)

    def query(self, **kwargs):
        return {"Items": list(reversed(self.items))}


def _event(method, farm_id, sub="user-1"):
    return {
        "requestContext": {
            "http": {"method": method},
            "authorizer": {"jwt": {"claims": {"sub": sub}}},
        },
        "pathParameters": {"id": farm_id},
    }


SAMPLE_FARM = {
    "farmId": "f1",
    "ownerId": "user-1",
    "name": "Demo Farm",
    "phone": "+919876543210",
    "email": "farmer@example.com",
    "crop": "grape",
    "stage": "berry",
    "lat": 19.9,
    "lon": 74.5,
    "language": "en",
}

SAMPLE_RESULT = {
    "farmId": "f1",
    "crop": "grape",
    "stage": "berry",
    "risk": "CRITICAL",
    "minTemp": 2.0,
    "from": "2026-12-18T03:00:00+05:30",
    "to": "2026-12-18T06:00:00+05:30",
    "reasons": ["Cold"],
    "advice": ["Cover"],
    "simulated": True,
    "hourly": [],
}


class AlertsAndSimulateApiTest(unittest.TestCase):
    def setUp(self):
        self.alerts_table = FakeAlertsTable()
        self.p1 = patch.object(alerts_service, "_alerts_table", return_value=self.alerts_table)
        self.p2 = patch.object(alerts_api, "_alerts_table", return_value=self.alerts_table)
        self.p1.start()
        self.p2.start()

    def tearDown(self):
        self.p1.stop()
        self.p2.stop()

    def test_simulate_and_alerts_owner_only(self):
        with patch.object(alerts_api, "get_farm", return_value=dict(SAMPLE_FARM)), \
             patch.object(alerts_api, "assess_farm", return_value=dict(SAMPLE_RESULT)), \
             patch.object(
                 alerts_service,
                 "notify",
                 return_value={"message": "Frost alert", "audioUrl": "https://signed-1"},
             ), \
             patch.object(alerts.voice, "get_audio_url", return_value="https://fresh-url"):
            self.assertEqual(alerts_api.lambda_handler(_event("POST", "f1", sub="user-2"))["statusCode"], 403)
            self.assertEqual(alerts_api.lambda_handler(_event("GET", "f1", sub="user-2"))["statusCode"], 403)

            sim_res = alerts_api.lambda_handler(_event("POST", "f1", sub="user-1"))
            self.assertEqual(sim_res["statusCode"], 200)
            self.assertTrue(json.loads(sim_res["body"])["simulated"])

            get_res = alerts_api.lambda_handler(_event("GET", "f1", sub="user-1"))
            self.assertEqual(get_res["statusCode"], 200)
            alerts_list = json.loads(get_res["body"])
            self.assertEqual(len(alerts_list), 1)
            self.assertEqual(alerts_list[0]["risk"], "CRITICAL")
            self.assertEqual(alerts_list[0]["audioUrl"], "https://fresh-url")

    def test_audio_key_stored_and_audio_url_never_stored(self):
        expected_key = alerts.voice.audio_key(SAMPLE_RESULT)
        with patch.object(
            alerts_service,
            "notify",
            return_value={"message": "Frost alert", "audioUrl": "https://signed-once"},
        ):
            item = alerts_service.send_alert(dict(SAMPLE_FARM), dict(SAMPLE_RESULT))

        self.assertEqual(item["audioKey"], expected_key)
        self.assertNotIn("audioUrl", item)
        self.assertNotIn("audioUrl", self.alerts_table.items[0])

    def test_no_audio_key_when_audio_url_empty(self):
        with patch.object(
            alerts_service,
            "notify",
            return_value={"message": "Frost alert", "audioUrl": ""},
        ):
            item = alerts_service.send_alert(dict(SAMPLE_FARM), dict(SAMPLE_RESULT))

        self.assertNotIn("audioKey", item)
        self.assertNotIn("audioUrl", item)

    def test_fresh_link_on_every_list_call_and_never_returns_stored_url(self):
        self.alerts_table.items.append(
            {
                "farmId": "f1",
                "time": "2026-12-18T18:00:00+05:30",
                "risk": "HIGH",
                "message": "Frost alert",
                "audioKey": "audio/f1/1234567890abcdef.mp3",
                "audioUrl": "https://stale-stored-url",
            }
        )
        self.alerts_table.items.append(
            {
                "farmId": "f1",
                "time": "2026-12-18T19:00:00+05:30",
                "risk": "CRITICAL",
                "message": "No audio alert",
                "audioUrl": "https://stale-without-key",
            }
        )

        with patch.object(alerts_api, "get_farm", return_value=dict(SAMPLE_FARM)), \
             patch.object(
                 alerts.voice,
                 "get_audio_url",
                 side_effect=["https://fresh-1", "https://fresh-2"],
             ) as mock_url:
            res1 = json.loads(alerts_api.lambda_handler(_event("GET", "f1"))["body"])
            res2 = json.loads(alerts_api.lambda_handler(_event("GET", "f1"))["body"])

        self.assertEqual(res1[0]["audioUrl"], None)
        self.assertEqual(res1[1]["audioUrl"], "https://fresh-1")
        self.assertEqual(res2[1]["audioUrl"], "https://fresh-2")
        self.assertEqual(mock_url.call_count, 2)

    def test_list_alerts_returns_none_on_link_failure(self):
        self.alerts_table.items.append(
            {
                "farmId": "f1",
                "time": "2026-12-18T18:00:00+05:30",
                "risk": "HIGH",
                "message": "Frost alert",
                "audioKey": "audio/f1/1234567890abcdef.mp3",
            }
        )
        with patch.object(alerts_api, "get_farm", return_value=dict(SAMPLE_FARM)), \
             patch.object(alerts.voice, "get_audio_url", side_effect=RuntimeError("s3-error")), \
             self.assertLogs(alerts_api.logger, level="WARNING") as logs:
            res = json.loads(alerts_api.lambda_handler(_event("GET", "f1"))["body"])

        self.assertEqual(res[0]["audioUrl"], None)
        self.assertIn("RuntimeError", "\n".join(logs.output))
        self.assertNotIn("s3-error", "\n".join(logs.output))

    def test_simulate_returns_200_and_result_when_sending_fails(self):
        with patch.object(alerts_api, "get_farm", return_value=dict(SAMPLE_FARM)), \
             patch.object(alerts_api, "assess_farm", return_value=dict(SAMPLE_RESULT)), \
             patch.object(alerts_service, "notify", side_effect=AlertSendError("RuntimeError")), \
             self.assertLogs(alerts_api.logger, level="ERROR") as logs:
            res = alerts_api.lambda_handler(_event("POST", "f1"))

        self.assertEqual(res["statusCode"], 200)
        self.assertEqual(json.loads(res["body"]), SAMPLE_RESULT)
        self.assertEqual(self.alerts_table.items, [])
        self.assertIn("send_failed farmId=f1 error=AlertSendError", "\n".join(logs.output))


if __name__ == "__main__":
    unittest.main()
