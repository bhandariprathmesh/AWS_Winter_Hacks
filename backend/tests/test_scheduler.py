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
    sys.modules["boto3"] = types.SimpleNamespace(resource=lambda *a, **kw: None)

from alerts.sender import AlertSendError
import scheduler


class FakeFarmsTable:
    def __init__(self, items):
        self.items = {it["farmId"]: dict(it) for it in items}

    def scan(self):
        return {"Items": list(self.items.values())}

    def update_item(self, Key, UpdateExpression, ExpressionAttributeValues):
        self.items[Key["farmId"]]["lastRisk"] = ExpressionAttributeValues[":r"]


class SchedulerTest(unittest.TestCase):
    def test_notifies_only_when_high_or_critical_and_changed(self):
        farms = FakeFarmsTable([
            {"farmId": "f1", "crop": "grape", "lastRisk": "LOW"},      # LOW -> HIGH: notify
            {"farmId": "f2", "crop": "grape", "lastRisk": "HIGH"},     # HIGH -> HIGH: skip
            {"farmId": "f3", "crop": "grape", "lastRisk": "HIGH"},     # HIGH -> CRITICAL: notify
            {"farmId": "f4", "crop": "grape", "lastRisk": None},       # None -> LOW: skip
        ])
        risks = {"f1": "HIGH", "f2": "HIGH", "f3": "CRITICAL", "f4": "LOW"}

        def fake_assess(farm, simulate=False):
            return {"farmId": farm["farmId"], "crop": "grape", "risk": risks[farm["farmId"]], "minTemp": 5.0}

        with patch.object(scheduler, "_farms_table", return_value=farms), \
             patch.object(scheduler, "assess_farm", side_effect=fake_assess), \
             patch.object(scheduler, "send_alert") as mock_send:
            summary = scheduler.lambda_handler()

        self.assertEqual(summary, {"checked": 4, "notified": 2, "failed": 0})
        notified_ids = [call.args[0]["farmId"] for call in mock_send.call_args_list]
        self.assertEqual(notified_ids, ["f1", "f3"])
        self.assertEqual(farms.items["f1"]["lastRisk"], "HIGH")
        self.assertEqual(farms.items["f4"]["lastRisk"], "LOW")

    def test_scheduler_continues_after_failures_and_preserves_last_risk_on_send_error(self):
        farms = FakeFarmsTable([
            {"farmId": "f_bad_assess", "crop": "grape", "lastRisk": "LOW"},
            {"farmId": "f_bad_send", "crop": "grape", "lastRisk": "LOW"},
            {"farmId": "f_ok_high", "crop": "grape", "lastRisk": "LOW"},
            {"farmId": "f_ok_mod", "crop": "grape", "lastRisk": "LOW"},
        ])

        def fake_assess(farm, simulate=False):
            fid = farm["farmId"]
            if fid == "f_bad_assess":
                raise RuntimeError("weather-down")
            risk = "MODERATE" if fid == "f_ok_mod" else "HIGH"
            return {"farmId": fid, "crop": "grape", "risk": risk, "minTemp": 5.0}

        def fake_send(farm, result):
            if farm["farmId"] == "f_bad_send":
                raise AlertSendError("RuntimeError")

        with patch.object(scheduler, "_farms_table", return_value=farms), \
             patch.object(scheduler, "assess_farm", side_effect=fake_assess), \
             patch.object(scheduler, "send_alert", side_effect=fake_send), \
             self.assertLogs(scheduler.logger, level="ERROR") as logs:
            summary = scheduler.lambda_handler()

        self.assertEqual(summary, {"checked": 4, "notified": 1, "failed": 2})
        self.assertEqual(farms.items["f_bad_assess"]["lastRisk"], "LOW")
        self.assertEqual(farms.items["f_bad_send"]["lastRisk"], "LOW")
        self.assertEqual(farms.items["f_ok_high"]["lastRisk"], "HIGH")
        self.assertEqual(farms.items["f_ok_mod"]["lastRisk"], "MODERATE")
        joined = "\n".join(logs.output)
        self.assertIn("f_bad_assess", joined)
        self.assertIn("RuntimeError", joined)
        self.assertIn("f_bad_send", joined)
        self.assertIn("AlertSendError", joined)


if __name__ == "__main__":
    unittest.main()
