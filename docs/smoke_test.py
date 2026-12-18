"""End-to-end smoke test for the deployed Frost Guard API (standard library only).

Environment variables:
  FROST_API_URL (or API_URL)        Base API Gateway URL, e.g. https://.../Prod
  FROST_ID_TOKEN (or ID_TOKEN)      Cognito IdToken for primary test user
  FROST_ID_TOKEN_2 (or ID_TOKEN_2)  Cognito IdToken for second user (403 check)
"""
import json
import os
import sys
import urllib.error
import urllib.request


def _request(method, url, token, body=None):
    headers = {"Authorization": f"Bearer {token}"}
    data = None
    if body is not None:
        headers["Content-Type"] = "application/json"
        data = json.dumps(body).encode("utf-8")
    req = urllib.request.Request(url, data=data, headers=headers, method=method)
    try:
        with urllib.request.urlopen(req, timeout=20) as resp:
            raw = resp.read().decode("utf-8", "replace")
            return resp.status, json.loads(raw) if raw else None
    except urllib.error.HTTPError as exc:
        raw = exc.read().decode("utf-8", "replace")
        try:
            parsed = json.loads(raw) if raw else None
        except json.JSONDecodeError:
            parsed = raw
        return exc.code, parsed
    except Exception as exc:
        return None, str(exc)


def _step(name, ok, detail=""):
    tag = "PASS" if ok else "FAIL"
    suffix = f" ({detail})" if detail else ""
    print(f"[{tag}] {name}{suffix}")
    return ok


def main():
    api_url = (os.environ.get("FROST_API_URL") or os.environ.get("API_URL") or "").strip().rstrip("/")
    token1 = (os.environ.get("FROST_ID_TOKEN") or os.environ.get("ID_TOKEN") or "").strip()
    token2 = (os.environ.get("FROST_ID_TOKEN_2") or os.environ.get("ID_TOKEN_2") or "").strip()

    missing = []
    if not api_url:
        missing.append("FROST_API_URL / API_URL")
    if not token1:
        missing.append("FROST_ID_TOKEN / ID_TOKEN")
    if not token2:
        missing.append("FROST_ID_TOKEN_2 / ID_TOKEN_2")
    if missing:
        _step("env_config", False, f"Missing environment variable(s): {', '.join(missing)}")
        return 1

    all_ok = True
    farm_payload = {
        "name": "Smoke Test Farm",
        "phone": os.environ.get("FROST_TEST_PHONE", "+910000000000"),
        "lat": 20.08,
        "lon": 74.11,
        "crop": "grape",
        "stage": "berry",
        "irrigation": "drip",
        "language": "mr",
    }

    status, data = _request("POST", f"{api_url}/farms", token1, farm_payload)
    farm_id = data.get("farmId") if isinstance(data, dict) else None
    ok = status in (200, 201) and bool(farm_id)
    all_ok &= _step("create_farm", ok, f"status={status}, farmId={farm_id}")
    if not farm_id:
        return 1

    _, before_alerts = _request("GET", f"{api_url}/farms/{farm_id}/alerts", token1)
    before_count = len(before_alerts) if isinstance(before_alerts, list) else 0

    status, risk_data = _request("GET", f"{api_url}/farms/{farm_id}/risk", token1)
    hourly = risk_data.get("hourly") if isinstance(risk_data, dict) else None
    ok = status == 200 and isinstance(hourly, list) and len(hourly) == 48
    all_ok &= _step("get_risk_48_hourly", ok, f"status={status}, hourly={len(hourly) if isinstance(hourly, list) else None}")

    print("WARNING: Running POST /farms/{id}/simulate will send a real alert (email/SMS if configured).")
    status, sim_data = _request("POST", f"{api_url}/farms/{farm_id}/simulate", token1)
    ok = status == 200 and isinstance(sim_data, dict) and sim_data.get("simulated") is True
    all_ok &= _step("simulate_alert", ok, f"status={status}, risk={sim_data.get('risk') if isinstance(sim_data, dict) else None}")

    status, after_alerts = _request("GET", f"{api_url}/farms/{farm_id}/alerts", token1)
    after_count = len(after_alerts) if isinstance(after_alerts, list) else 0
    ok = status == 200 and isinstance(after_alerts, list) and after_count > before_count
    all_ok &= _step("alerts_new_entry", ok, f"status={status}, before={before_count}, after={after_count}")

    status, _ = _request("GET", f"{api_url}/farms/{farm_id}/risk", token2)
    ok = status == 403
    all_ok &= _step("second_user_403", ok, f"status={status}")

    return 0 if all_ok else 1


if __name__ == "__main__":
    sys.exit(main())
