import json
import os
import sys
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

    def test_simulate_creates_alert_and_get_alerts_returns_it(self):
        farm = {"farmId": "f1", "name": "Demo Farm", "crop": "grape", "stage": "berry", "lat": 19.9, "lon": 74.5}
        fake_result = {
            "farmId": "f1", "crop": "grape", "stage": "berry", "risk": "CRITICAL",
            "minTemp": 2.0, "from": "2026-12-18T03:00", "to": "2026-12-18T06:00",
            "reasons": ["Cold"], "advice": ["Cover"], "simulated": True, "hourly": [],
        }

        with patch.object(alerts_api, "get_farm", return_value=farm), \
             patch.object(alerts_api, "assess_farm", return_value=fake_result):
            sim_res = alerts_api.lambda_handler(
                {"requestContext": {"http": {"method": "POST"}}, "pathParameters": {"id": "f1"}}
            )

        self.assertEqual(sim_res["statusCode"], 200)
        self.assertTrue(json.loads(sim_res["body"])["simulated"])

        get_res = alerts_api.lambda_handler(
            {"requestContext": {"http": {"method": "GET"}}, "pathParameters": {"id": "f1"}}
        )
        self.assertEqual(get_res["statusCode"], 200)
        alerts_list = json.loads(get_res["body"])
        self.assertEqual(len(alerts_list), 1)
        self.assertEqual(alerts_list[0]["risk"], "CRITICAL")
        self.assertIn("message", alerts_list[0])


if __name__ == "__main__":
    unittest.main()
