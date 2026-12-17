import json
import os
import sys
import time
import types
import unittest
from unittest.mock import patch

sys.path.insert(0, os.path.join(os.path.dirname(__file__), "..", "src"))

if "boto3" not in sys.modules:
    sys.modules["boto3"] = types.SimpleNamespace(resource=lambda *a, **kw: None)

import risk_api
import risk_service


class FakeTable:
    def __init__(self, key_name, items=None):
        self.key_name = key_name
        self.items = items or {}

    def get_item(self, Key):
        item = self.items.get(Key[self.key_name])
        return {"Item": item} if item else {}

    def put_item(self, Item):
        self.items[Item[self.key_name]] = Item


SAMPLE_HOURLY = [
    {"time": f"2026-12-18T0{h}:00", "temp": 7.0, "humidity": 80, "dewPoint": 4.0, "wind": 3.0, "cloud": 0}
    for h in range(8)
]
SAMPLE_ELEV = [500.0] * 9


class RiskApiTest(unittest.TestCase):
    def setUp(self):
        self.farms = FakeTable(
            "farmId",
            {"f1": {"farmId": "f1", "crop": "grape", "stage": "berry", "lat": 19.9, "lon": 74.5}},
        )
        self.cache = FakeTable("cacheKey")
        self.p1 = patch.object(risk_service, "_farms_table", return_value=self.farms)
        self.p2 = patch.object(risk_service, "_cache_table", return_value=self.cache)
        self.p1.start()
        self.p2.start()

    def tearDown(self):
        self.p1.stop()
        self.p2.stop()

    def test_get_risk_not_found(self):
        res = risk_api.lambda_handler(
            {"requestContext": {"http": {"method": "GET"}}, "pathParameters": {"id": "missing"}}
        )
        self.assertEqual(res["statusCode"], 404)

    def test_get_risk_populates_and_uses_weather_cache(self):
        with patch.object(risk_service._engine_risk, "fetch_forecast", return_value=SAMPLE_HOURLY) as ff, \
             patch.object(risk_service._engine_risk, "fetch_elevations", return_value=SAMPLE_ELEV) as fe:
            event = {"requestContext": {"http": {"method": "GET"}}, "pathParameters": {"id": "f1"}}
            res1 = risk_api.lambda_handler(event)
            self.assertEqual(res1["statusCode"], 200)
            body1 = json.loads(res1["body"])
            self.assertEqual(body1["risk"], "HIGH")
            self.assertEqual(body1["farmId"], "f1")
            self.assertEqual(ff.call_count, 1)
            self.assertEqual(fe.call_count, 1)

            # Second call within TTL should hit WeatherCache and not call Open-Meteo again
            res2 = risk_api.lambda_handler(event)
            self.assertEqual(res2["statusCode"], 200)
            self.assertEqual(ff.call_count, 1)
            self.assertEqual(fe.call_count, 1)

            # Expired TTL forces refresh
            self.cache.items["19.9:74.5"]["ttl"] = int(time.time()) - 10
            risk_api.lambda_handler(event)
            self.assertEqual(ff.call_count, 2)


if __name__ == "__main__":
    unittest.main()
