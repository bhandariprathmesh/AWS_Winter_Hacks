import json
import os
import sys
import types
import unittest
from decimal import Decimal
from unittest.mock import patch

REPO_ROOT = os.path.abspath(os.path.join(os.path.dirname(__file__), "..", ".."))
SRC_DIR = os.path.join(os.path.dirname(__file__), "..", "src")
for path in (SRC_DIR, REPO_ROOT):
    if path not in sys.path:
        sys.path.insert(0, path)

if "boto3" not in sys.modules:
    sys.modules["boto3"] = types.SimpleNamespace(resource=lambda *a, **kw: None)

import alerts.sender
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


BASE_PAYLOAD = {
    "name": "Nashik Vineyard",
    "phone": "+910000000000",
    "email": "farmer@example.com",
    "lat": 19.99,
    "lon": 73.78,
    "crop": "grape",
    "stage": "berry",
    "irrigation": "drip",
    "language": "mr",
}


class FarmsApiTest(unittest.TestCase):
    def setUp(self):
        self.table = FakeTable()
        self.patcher = patch.object(farms, "_farms_table", return_value=self.table)
        self.patcher.start()

    def tearDown(self):
        self.patcher.stop()

    def test_post_and_get_farms_scoped_by_owner(self):
        res = farms.lambda_handler(_event("POST", dict(BASE_PAYLOAD), sub="user-1"))
        self.assertEqual(res["statusCode"], 201)
        created = json.loads(res["body"])
        stored = self.table.items[created["farmId"]]
        self.assertEqual(stored["ownerId"], "user-1")
        self.assertEqual(stored["email"], "farmer@example.com")
        self.assertIsInstance(stored["lat"], Decimal)

        # User 1 sees their farm without email field
        res_u1 = farms.lambda_handler(_event("GET", sub="user-1"))
        self.assertEqual(res_u1["statusCode"], 200)
        listed = json.loads(res_u1["body"])
        self.assertEqual(len(listed), 1)
        self.assertNotIn("email", listed[0])

        # User 2 sees empty list
        res_u2 = farms.lambda_handler(_event("GET", sub="user-2"))
        self.assertEqual(res_u2["statusCode"], 200)
        self.assertEqual(json.loads(res_u2["body"]), [])

    def test_post_validation_and_unauthorized(self):
        self.assertEqual(farms.lambda_handler(_event("GET", sub=None))["statusCode"], 401)
        self.assertEqual(farms.lambda_handler(_event("POST", {"name": "Test"}))["statusCode"], 400)
        bad_crop = {**BASE_PAYLOAD, "crop": "wheat"}
        self.assertEqual(farms.lambda_handler(_event("POST", bad_crop))["statusCode"], 400)

        for bad_email in (None, "", "   ", "not-an-email"):
            payload = dict(BASE_PAYLOAD)
            if bad_email is None:
                payload.pop("email", None)
            else:
                payload["email"] = bad_email
            res = farms.lambda_handler(_event("POST", payload))
            self.assertEqual(res["statusCode"], 400)
            self.assertEqual(json.loads(res["body"]), {"error": "Valid email required"})

    def test_create_farm_normalizes_email_and_language(self):
        payload = {**BASE_PAYLOAD, "email": "  Farmer@Example.COM ", "language": " HI "}
        res = farms.lambda_handler(_event("POST", payload))
        self.assertEqual(res["statusCode"], 201)
        farm_id = json.loads(res["body"])["farmId"]
        self.assertEqual(self.table.items[farm_id]["email"], "farmer@example.com")
        self.assertEqual(self.table.items[farm_id]["language"], "hi")

        unsupported = {**BASE_PAYLOAD, "language": "fr"}
        res2 = farms.lambda_handler(_event("POST", unsupported))
        self.assertEqual(res2["statusCode"], 201)
        farm_id2 = json.loads(res2["body"])["farmId"]
        self.assertEqual(self.table.items[farm_id2]["language"], "en")

    def test_subscribe_email_only_when_email_channel_active_and_ignores_failure(self):
        with patch.dict(os.environ, {"ALERT_CHANNEL": "ses"}, clear=False), \
             patch.object(alerts.sender, "subscribe_email") as sub_mock:
            res = farms.lambda_handler(_event("POST", dict(BASE_PAYLOAD)))
        self.assertEqual(res["statusCode"], 201)
        sub_mock.assert_not_called()

        with patch.dict(os.environ, {"ALERT_CHANNEL": "ses, email"}, clear=False), \
             patch.object(alerts.sender, "subscribe_email") as sub_mock:
            res = farms.lambda_handler(_event("POST", dict(BASE_PAYLOAD)))
        self.assertEqual(res["statusCode"], 201)
        sub_mock.assert_called_once_with("farmer@example.com")

        with patch.dict(os.environ, {"ALERT_CHANNEL": "email"}, clear=False), \
             patch.object(alerts.sender, "subscribe_email", side_effect=RuntimeError("sns-err")), \
             self.assertLogs(farms.logger, level="WARNING") as logs:
            res = farms.lambda_handler(_event("POST", dict(BASE_PAYLOAD)))
        self.assertEqual(res["statusCode"], 201)
        self.assertIn("RuntimeError", "\n".join(logs.output))
        self.assertNotIn("farmer@example.com", "\n".join(logs.output))


if __name__ == "__main__":
    unittest.main()
