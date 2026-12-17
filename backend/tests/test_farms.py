import json
import os
import sys
import types
import unittest
from decimal import Decimal
from unittest.mock import patch

sys.path.insert(0, os.path.join(os.path.dirname(__file__), "..", "src"))

# Provide a minimal boto3 stub so unit tests run without AWS SDK installed locally.
if "boto3" not in sys.modules:
    sys.modules["boto3"] = types.SimpleNamespace(resource=lambda *a, **kw: None)

import farms


class FakeTable:
    def __init__(self):
        self.items = {}

    def put_item(self, Item):
        self.items[Item["farmId"]] = Item

    def scan(self):
        return {"Items": list(self.items.values())}


class FarmsApiTest(unittest.TestCase):
    def setUp(self):
        self.table = FakeTable()
        self.patcher = patch.object(farms, "_farms_table", return_value=self.table)
        self.patcher.start()

    def tearDown(self):
        self.patcher.stop()

    def test_post_and_get_farms(self):
        payload = {
            "name": "Nashik Vineyard",
            "phone": "+910000000000",
            "lat": 19.99,
            "lon": 73.78,
            "crop": "grape",
            "stage": "berry",
            "irrigation": "drip",
            "language": "mr",
        }
        res = farms.lambda_handler(
            {"requestContext": {"http": {"method": "POST"}}, "body": json.dumps(payload)}
        )
        self.assertEqual(res["statusCode"], 201)
        created = json.loads(res["body"])
        self.assertIn("farmId", created)
        self.assertIsInstance(self.table.items[created["farmId"]]["lat"], Decimal)

        res_get = farms.lambda_handler({"requestContext": {"http": {"method": "GET"}}})
        self.assertEqual(res_get["statusCode"], 200)
        items = json.loads(res_get["body"])
        self.assertEqual(len(items), 1)
        self.assertEqual(items[0]["farmId"], created["farmId"])
        self.assertEqual(items[0]["lat"], 19.99)
        self.assertEqual(items[0]["language"], "mr")

    def test_post_validation(self):
        res_missing = farms.lambda_handler(
            {"requestContext": {"http": {"method": "POST"}}, "body": json.dumps({"name": "Test"})}
        )
        self.assertEqual(res_missing["statusCode"], 400)

        res_crop = farms.lambda_handler(
            {
                "requestContext": {"http": {"method": "POST"}},
                "body": json.dumps(
                    {"name": "A", "phone": "1", "lat": 19.9, "lon": 74.5, "crop": "wheat"}
                ),
            }
        )
        self.assertEqual(res_crop["statusCode"], 400)


if __name__ == "__main__":
    unittest.main()
