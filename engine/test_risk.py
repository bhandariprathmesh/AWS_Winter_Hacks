import unittest
from risk import assess, valley_penalty

def hours(temp, wind=3, cloud=0):
    return [{"time": f"2026-12-18T{h:02}:00", "temp": temp, "humidity": 80,
             "dewPoint": 5, "wind": wind, "cloud": cloud} for h in range(8)]

FLAT = [500] * 9
LOWLAND = [480] + [500] * 8
FARM = {"farmId": "f1", "crop": "grape", "lat": 19.9, "lon": 74.5}

class RiskTest(unittest.TestCase):
    def run_case(self, rows, elev=FLAT, **kw):
        return assess(FARM, hourly=rows, elevations=elev, **kw)

    def test_bands(self):
        for t, level in [(13, "LOW"), (12, "MODERATE"), (8, "HIGH"), (4, "CRITICAL")]:
            res = self.run_case(hours(t))
            self.assertEqual(res["risk"], level)
            self.assertEqual(res["bands"], {"moderate": 12, "high": 8, "critical": 4})

        tomato = assess({"farmId": "f2", "crop": "tomato", "lat": 19.9, "lon": 74.5},
                        hourly=hours(4), elevations=FLAT)
        self.assertEqual(tomato["bands"], {"moderate": 10, "high": 4, "critical": 2})

    def test_valley(self):
        self.assertEqual(valley_penalty(LOWLAND), 2.0)
        flat_res = self.run_case(hours(9), FLAT)
        self.assertEqual(flat_res["valleyPenalty"], 0.0)
        low_res = self.run_case(hours(9), LOWLAND)
        self.assertEqual(low_res["risk"], "HIGH")
        self.assertEqual(low_res["valleyPenalty"], 2.0)
        self.assertEqual(self.run_case(hours(9, wind=20), LOWLAND)["minTemp"], 9)

    def test_simulate(self):
        r = self.run_case(hours(20), simulate=True)
        self.assertEqual((r["risk"], r["from"], r["to"]),
                         ("CRITICAL", "2026-12-18T03:00", "2026-12-18T06:00"))

if __name__ == "__main__":
    unittest.main()