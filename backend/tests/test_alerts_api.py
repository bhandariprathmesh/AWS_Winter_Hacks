import json
import os
import sys
import time
import types
import unittest
from unittest.mock import patch

sys.path.insert(0, os.path.join(os.path.dirname(__file__), "..", "src"))

if "boto3" not in sys.modules:
    boto3_mod = types.ModuleType("boto3")
    boto3_mod.resource = lambda *a, **kw: None
    dyn_mod = types.ModuleType("boto3.dynamodb")
    cond_mod = types.ModuleType("boto3.dynamodb.conditions")
    cond_mod.Key = lambda name: types.SimpleNamespace(eq=lambda v: (name, v))
    sys.modules["boto3"] = boto3_mod
    sys.modules["boto3.dynamodb"] = dyn_mod
    sys.modules["boto3.dynamodb.conditions"] = cond_mod

import alerts_api
import alerts_service


class FakeAlertsTable:
    def __init__(self):
        self.items = []

    def put_item(self, Item):
        self.items.append(Item)

    def query(self, **kwargs):
        return {"Items": list(reversed(self.items))}


class FakeFarmsTable:
    def __init__(self):
        self.updated = []

    def update_item(self, Key, UpdateExpression, ExpressionAttributeValues):
        self.updated.append((Key["farmId"], ExpressionAttributeValues[":t"]))


def _event(method, farm_id, sub="user-1"):
    return {
        "requestContext": {
            "http": {"method": method},
            "authorizer": {"jwt": {"claims": {"sub": sub}}},
        },
        "pathParameters": {"id": farm_id},
    }


class AlertsAndSimulateApiTest(unittest.TestCase):
    def setUp(self):
        self.alerts_table = FakeAlertsTable()
        self.farms_table = FakeFarmsTable()
        self.p1 = patch.object(alerts_service, "_alerts_table", return_value=self.alerts_table)
        self.p2 = patch.object(alerts_api, "_alerts_table", return_value=self.alerts_table)
        self.p3 = patch.object(alerts_service, "_farms_table", return_value=self.farms_table)
        self.p1.start()
        self.p2.start()
        self.p3.start()

    def tearDown(self):
        self.p1.stop()
        self.p2.stop()
        self.p3.stop()

    def test_simulate_stores_audio_key_and_get_alerts_presigns_fresh_url(self):
        farm = {"farmId": "f1", "ownerId": "user-1", "name": "Demo Farm", "crop": "grape", "lat": 19.9, "lon": 74.5}
        fake_result = {
            "farmId": "f1", "crop": "grape", "risk": "CRITICAL",
            "minTemp": 2.0, "from": "2026-12-18T03:00", "to": "2026-12-18T06:00",
            "reasons": ["Cold"], "advice": ["Cover"], "simulated": True, "hourly": [],
        }

        with patch.object(alerts_api, "get_farm", return_value=farm), \
             patch.object(alerts_api, "assess_farm", return_value=fake_result), \
             patch.object(alerts_service, "notify", return_value={"message": "Alert!", "audioUrl": "https://signed/1"}), \
             patch.object(alerts_service, "audio_key", return_value="audio/f1/abc123.mp3"), \
             patch.object(alerts_service, "get_audio_url", return_value="https://fresh-signed/2"):
            self.assertEqual(alerts_api.lambda_handler(_event("POST", "f1", sub="user-2"))["statusCode"], 403)
            self.assertEqual(alerts_api.lambda_handler(_event("GET", "f1", sub="user-2"))["statusCode"], 403)

            sim_res = alerts_api.lambda_handler(_event("POST", "f1", sub="user-1"))
            self.assertEqual(sim_res["statusCode"], 200)
            self.assertEqual(self.alerts_table.items[0]["audioKey"], "audio/f1/abc123.mp3")
            self.assertNotIn("audioUrl", self.alerts_table.items[0])

            get_res = alerts_api.lambda_handler(_event("GET", "f1", sub="user-1"))
            self.assertEqual(get_res["statusCode"], 200)
            alerts_list = json.loads(get_res["body"])
            self.assertEqual(alerts_list[0]["audioUrl"], "https://fresh-signed/2")

    def test_simulate_respects_cooldown_and_returns_200_on_send_error(self):
        recent_farm = {"farmId": "f1", "ownerId": "user-1", "lastAlertAt": int(time.time())}
        with patch.object(alerts_api, "get_farm", return_value=recent_farm):
            res = alerts_api.lambda_handler(_event("POST", "f1", sub="user-1"))
            self.assertEqual(res["statusCode"], 429)

        old_farm = {"farmId": "f1", "ownerId": "user-1", "crop": "grape", "lastAlertAt": 0}
        fake_result = {"farmId": "f1", "risk": "CRITICAL"}
        with patch.object(alerts_api, "get_farm", return_value=old_farm), \
             patch.object(alerts_api, "assess_farm", return_value=fake_result), \
             patch.object(alerts_service, "notify", side_effect=alerts_service.AlertSendError("SnsError")), \
             self.assertLogs(alerts_api.logger, level="ERROR") as logs:
            res = alerts_api.lambda_handler(_event("POST", "f1", sub="user-1"))
            self.assertEqual(res["statusCode"], 200)
            self.assertEqual(json.loads(res["body"]), fake_result)
            self.assertEqual(len(self.alerts_table.items), 0)
            self.assertIn("send_failed farmId=f1 error=AlertSendError", "\n".join(logs.output))

    def test_list_alerts_returns_none_for_missing_key_or_presign_error(self):
        self.alerts_table.items.append(
            {"farmId": "f1", "time": "2026-12-18T18:00:00+05:30", "risk": "HIGH", "message": "No key"}
        )
        self.alerts_table.items.append(
            {
                "farmId": "f1",
                "time": "2026-12-18T19:00:00+05:30",
                "risk": "CRITICAL",
                "message": "Has key",
                "audioKey": "audio/f1/abc123.mp3",
            }
        )
        farm = {"farmId": "f1", "ownerId": "user-1"}
        with patch.object(alerts_api, "get_farm", return_value=farm), \
             patch.object(alerts_service, "get_audio_url", side_effect=RuntimeError("s3-secret")), \
             self.assertLogs(alerts_api.logger, level="WARNING") as logs:
            res = alerts_api.lambda_handler(_event("GET", "f1", sub="user-1"))

        self.assertEqual(res["statusCode"], 200)
        items = json.loads(res["body"])
        self.assertIsNone(items[0]["audioUrl"])
        self.assertIsNone(items[1]["audioUrl"])
        self.assertIn("RuntimeError", "\n".join(logs.output))
        self.assertNotIn("s3-secret", "\n".join(logs.output))


if __name__ == "__main__":
    unittest.main()
