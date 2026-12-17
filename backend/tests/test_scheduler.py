import os
import sys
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

        self.assertEqual(summary, {"checked": 4, "notified": 2})
        notified_ids = [call.args[0]["farmId"] for call in mock_send.call_args_list]
        self.assertEqual(notified_ids, ["f1", "f3"])
        self.assertEqual(farms.items["f1"]["lastRisk"], "HIGH")
        self.assertEqual(farms.items["f4"]["lastRisk"], "LOW")


if __name__ == "__main__":
    unittest.main()
