import json
import os
import sys
import types
import unittest
from decimal import Decimal
from unittest.mock import patch

sys.path.insert(0, os.path.join(os.path.dirname(__file__), "..", "src"))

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


def _event(method, body=None, sub="user-1"):
    ev = {"requestContext": {"http": {"method": method}}}
    if sub is not None:
        ev["requestContext"]["authorizer"] = {"jwt": {"claims": {"sub": sub}}}
    if body is not None:
        ev["body"] = json.dumps(body)
    return ev


class FarmsApiTest(unittest.TestCase):
    def setUp(self):
        self.table = FakeTable()
        self.patcher = patch.object(farms, "_farms_table", return_value=self.table)
        self.patcher.start()

    def tearDown(self):
        self.patcher.stop()

    def test_post_and_get_farms_scoped_by_owner(self):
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
        res = farms.lambda_handler(_event("POST", payload, sub="user-1"))
        self.assertEqual(res["statusCode"], 201)
        created = json.loads(res["body"])
        self.assertEqual(self.table.items[created["farmId"]]["ownerId"], "user-1")
        self.assertIsInstance(self.table.items[created["farmId"]]["lat"], Decimal)

        # User 1 sees their farm
        res_u1 = farms.lambda_handler(_event("GET", sub="user-1"))
        self.assertEqual(res_u1["statusCode"], 200)
        self.assertEqual(len(json.loads(res_u1["body"])), 1)

        # User 2 sees empty list
        res_u2 = farms.lambda_handler(_event("GET", sub="user-2"))
        self.assertEqual(res_u2["statusCode"], 200)
        self.assertEqual(json.loads(res_u2["body"]), [])

    def test_post_validation_and_unauthorized(self):
        self.assertEqual(farms.lambda_handler(_event("GET", sub=None))["statusCode"], 401)
        self.assertEqual(farms.lambda_handler(_event("POST", {"name": "Test"}))["statusCode"], 400)
        bad_crop = {"name": "A", "phone": "1", "lat": 19.9, "lon": 74.5, "crop": "wheat"}
        self.assertEqual(farms.lambda_handler(_event("POST", bad_crop))["statusCode"], 400)


if __name__ == "__main__":
    unittest.main()
