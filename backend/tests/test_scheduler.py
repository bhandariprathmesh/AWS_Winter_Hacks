import os
import sys
import time
import types
import unittest
from unittest.mock import patch

sys.path.insert(0, os.path.join(os.path.dirname(__file__), "..", "src"))

if "boto3" not in sys.modules:
    sys.modules["boto3"] = types.SimpleNamespace(resource=lambda *a, **kw: None)

import scheduler


class FakeFarmsTable:
    def __init__(self, items):
        self.items = {it["farmId"]: dict(it) for it in items}

    def scan(self):
        return {"Items": list(self.items.values())}

    def update_item(self, Key, UpdateExpression, ExpressionAttributeValues):
        self.items[Key["farmId"]]["lastRisk"] = ExpressionAttributeValues[":r"]


class SchedulerTest(unittest.TestCase):
    def test_notifies_only_when_high_or_critical_changed_and_not_in_cooldown(self):
        now = int(time.time())
        farms = FakeFarmsTable([
            {"farmId": "f1", "crop": "grape", "lastRisk": "LOW", "lastAlertAt": 0},       # notify + update
            {"farmId": "f2", "crop": "grape", "lastRisk": "HIGH", "lastAlertAt": 0},      # unchanged: skip
            {"farmId": "f3", "crop": "grape", "lastRisk": "HIGH", "lastAlertAt": now},    # cooldown: skip + keep lastRisk
            {"farmId": "f4", "crop": "grape", "lastRisk": None, "lastAlertAt": 0},        # LOW: update lastRisk, no notify
            {"farmId": "f5", "crop": "grape", "lastRisk": "LOW", "lastAlertAt": 0},       # send fails: keep lastRisk=LOW
        ])
        risks = {"f1": "HIGH", "f2": "HIGH", "f3": "CRITICAL", "f4": "LOW", "f5": "CRITICAL"}

        def fake_assess(farm, simulate=False):
            return {"farmId": farm["farmId"], "crop": "grape", "risk": risks[farm["farmId"]], "minTemp": 5.0}

        def fake_send(farm, result):
            if farm["farmId"] == "f5":
                raise scheduler.AlertSendError("SesError")

        with patch.object(scheduler, "_farms_table", return_value=farms), \
             patch.object(scheduler, "assess_farm", side_effect=fake_assess), \
             patch.object(scheduler, "send_alert", side_effect=fake_send) as mock_send:
            summary = scheduler.lambda_handler()

        self.assertEqual(summary, {"checked": 5, "notified": 1, "failed": 1})
        notified_ids = [call.args[0]["farmId"] for call in mock_send.call_args_list]
        self.assertEqual(notified_ids, ["f1", "f5"])
        self.assertEqual(farms.items["f1"]["lastRisk"], "HIGH")
        self.assertEqual(farms.items["f3"]["lastRisk"], "HIGH")
        self.assertEqual(farms.items["f4"]["lastRisk"], "LOW")
        self.assertEqual(farms.items["f5"]["lastRisk"], "LOW")

    def test_scheduler_continues_after_assess_failure(self):
        farms = FakeFarmsTable([
            {"farmId": "f_bad", "crop": "grape", "lastRisk": "LOW", "lastAlertAt": 0},
            {"farmId": "f_ok", "crop": "grape", "lastRisk": "LOW", "lastAlertAt": 0},
        ])

        def fake_assess(farm, simulate=False):
            if farm["farmId"] == "f_bad":
                raise RuntimeError("weather-down")
            return {"farmId": farm["farmId"], "crop": "grape", "risk": "HIGH", "minTemp": 5.0}

        with patch.object(scheduler, "_farms_table", return_value=farms), \
             patch.object(scheduler, "assess_farm", side_effect=fake_assess), \
             patch.object(scheduler, "send_alert") as mock_send, \
             self.assertLogs(scheduler.logger, level="ERROR") as logs:
            summary = scheduler.lambda_handler()

        self.assertEqual(summary, {"checked": 2, "notified": 1, "failed": 1})
        mock_send.assert_called_once()
        self.assertEqual(farms.items["f_bad"]["lastRisk"], "LOW")
        self.assertEqual(farms.items["f_ok"]["lastRisk"], "HIGH")
        joined = "\n".join(logs.output)
        self.assertIn("f_bad", joined)
        self.assertIn("RuntimeError", joined)


if __name__ == "__main__":
    unittest.main()
