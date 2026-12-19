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

from alerts.sender import AlertSendError, normalize_email
import farms


class FakeTable:
    def __init__(self):
        self.items = {}

    def put_item(self, Item):
        self.items[Item["farmId"]] = Item

    def scan(self):
        return {"Items": list(self.items.values())}


def _event(method, body=None, sub="user-1", email=None):
    ev = {"requestContext": {"http": {"method": method}}}
    if sub is not None:
        claims = {"sub": sub}
        if email is not None:
            claims["email"] = email
        ev["requestContext"]["authorizer"] = {"jwt": {"claims": claims}}
    if body is not None:
        ev["body"] = json.dumps(body)
    return ev


class FarmsApiTest(unittest.TestCase):
    def setUp(self):
        self.table = FakeTable()
        self.patcher = patch.object(farms, "_farms_table", return_value=self.table)
        self.patcher.start()
        self.ses_patcher = patch.object(farms, "ensure_ses_identity", return_value="created")
        self.ses_patcher.start()
        self.addCleanup(self.ses_patcher.stop)
        self.sns_patcher = patch.object(
            farms, "subscribe_email", side_effect=lambda email: normalize_email(email)
        )
        self.sns_patcher.start()
        self.addCleanup(self.sns_patcher.stop)

    def tearDown(self):
        self.patcher.stop()

    def test_post_and_get_farms_scoped_by_owner_and_subscribes_email(self):
        payload = {
            "name": "Nashik Vineyard",
            "phone": "+910000000000",
            "email": "Farmer@Example.com",
            "lat": 19.99,
            "lon": 73.78,
            "crop": "grape",
            "stage": "berry",
            "irrigation": "drip",
            "language": "mr",
        }
        with patch.dict(os.environ, {"ALERT_CHANNEL": "email"}), \
             patch.object(farms, "subscribe_email") as mock_sub:
            res = farms.lambda_handler(_event("POST", payload, sub="user-1"))

        self.assertEqual(res["statusCode"], 201)
        mock_sub.assert_called_once_with("farmer@example.com")
        created = json.loads(res["body"])
        saved = self.table.items[created["farmId"]]
        self.assertEqual(saved["ownerId"], "user-1")
        self.assertEqual(saved["email"], "farmer@example.com")
        self.assertIsInstance(saved["lat"], Decimal)

        res_u1 = farms.lambda_handler(_event("GET", sub="user-1"))
        self.assertEqual(res_u1["statusCode"], 200)
        self.assertEqual(len(json.loads(res_u1["body"])), 1)

        res_u2 = farms.lambda_handler(_event("GET", sub="user-2"))
        self.assertEqual(res_u2["statusCode"], 200)
        self.assertEqual(json.loads(res_u2["body"]), [])

    def test_post_validation_and_email_required_when_email_channel(self):
        self.assertEqual(farms.lambda_handler(_event("GET", sub=None))["statusCode"], 401)
        self.assertEqual(farms.lambda_handler(_event("POST", {"name": "Test"}))["statusCode"], 400)
        with patch.dict(os.environ, {"ALERT_CHANNEL": "ses"}):
            no_email = {"name": "A", "phone": "1", "lat": 19.9, "lon": 74.5, "crop": "grape"}
            self.assertEqual(farms.lambda_handler(_event("POST", no_email))["statusCode"], 400)
            # Falls back to JWT email claim when body omits email
            res_jwt = farms.lambda_handler(_event("POST", no_email, email="JwtUser@Example.com"))
            self.assertEqual(res_jwt["statusCode"], 201)
            fid = json.loads(res_jwt["body"])["farmId"]
            self.assertEqual(self.table.items[fid]["email"], "jwtuser@example.com")

        with patch.dict(os.environ, {"ALERT_CHANNEL": "email"}):
            bad_email = {"name": "A", "phone": "1", "lat": 19.9, "lon": 74.5, "crop": "grape", "email": "bad-email"}
            self.assertEqual(farms.lambda_handler(_event("POST", bad_email))["statusCode"], 400)

    def test_failed_subscribe_logs_class_name_and_still_returns_201(self):
        payload = {
            "name": "Nashik Vineyard",
            "phone": "+910000000000",
            "email": "farmer@example.com",
            "lat": 19.99,
            "lon": 73.78,
            "crop": "grape",
        }
        with patch.dict(os.environ, {"ALERT_CHANNEL": "email"}), \
             patch.object(farms, "subscribe_email", side_effect=AlertSendError("SnsError")), \
             self.assertLogs(farms.logger, level="WARNING") as logs:
            res = farms.lambda_handler(_event("POST", payload, sub="user-1"))

        self.assertEqual(res["statusCode"], 201)
        created = json.loads(res["body"])
        self.assertIn(created["farmId"], self.table.items)
        joined = "\n".join(logs.output)
        self.assertIn("AlertSendError", joined)
        self.assertNotIn("farmer@example.com", joined)

    def test_ensure_ses_identity_statuses_for_ses_channel(self):
        payload = {
            "name": "Nashik Vineyard",
            "phone": "+910000000000",
            "email": "  Farmer@Example.COM ",
            "lat": 19.99,
            "lon": 73.78,
            "crop": "grape",
        }
        for channel, status in (("ses", "created"), ("ses,email", "exists")):
            with patch.dict(os.environ, {"ALERT_CHANNEL": channel}), \
                 patch.object(farms, "subscribe_email"), \
                 patch.object(farms, "ensure_ses_identity", return_value=status) as mock_verify:
                res = farms.lambda_handler(_event("POST", dict(payload), sub="user-1"))

            self.assertEqual(res["statusCode"], 201)
            body = json.loads(res["body"])
            self.assertEqual(body["emailVerification"], status)
            mock_verify.assert_called_once_with("farmer@example.com")

    def test_ensure_ses_identity_failure_still_returns_201_and_logs_class_name(self):
        payload = {
            "name": "Nashik Vineyard",
            "phone": "+910000000000",
            "email": "farmer@example.com",
            "lat": 19.99,
            "lon": 73.78,
            "crop": "grape",
        }
        with patch.dict(os.environ, {"ALERT_CHANNEL": "ses"}), \
             patch.object(
                 farms,
                 "ensure_ses_identity",
                 side_effect=RuntimeError("farmer@example.com secret-ses-error"),
             ), \
             self.assertLogs(farms.logger, level="WARNING") as logs:
            res = farms.lambda_handler(_event("POST", payload, sub="user-1"))

        self.assertEqual(res["statusCode"], 201)
        body = json.loads(res["body"])
        self.assertIn(body["farmId"], self.table.items)
        self.assertEqual(body["emailVerification"], "failed")
        joined = "\n".join(logs.output)
        self.assertIn("RuntimeError", joined)
        self.assertNotIn("farmer@example.com", joined)
        self.assertNotIn("secret-ses-error", joined)

    def test_ensure_ses_identity_skipped_for_non_ses_channels(self):
        payload = {
            "name": "Nashik Vineyard",
            "phone": "+910000000000",
            "email": "farmer@example.com",
            "lat": 19.99,
            "lon": 73.78,
            "crop": "grape",
        }
        for channel in ("email", "mock"):
            with patch.dict(os.environ, {"ALERT_CHANNEL": channel}), \
                 patch.object(farms, "subscribe_email"), \
                 patch.object(farms, "ensure_ses_identity") as mock_verify:
                res = farms.lambda_handler(_event("POST", dict(payload), sub="user-1"))

            self.assertEqual(res["statusCode"], 201)
            self.assertEqual(json.loads(res["body"])["emailVerification"], "skipped")
            mock_verify.assert_not_called()


if __name__ == "__main__":
    unittest.main()
