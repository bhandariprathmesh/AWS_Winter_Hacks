"""Alert service integrating M4 alerts.notify, audio keys, and per-farm cooldown."""
import os
import sys
import time
from datetime import datetime, timedelta, timezone
from db import get_table

IST = timezone(timedelta(hours=5, minutes=30))
ALERT_COOLDOWN_SECONDS = 300  # 5 minutes

_ROOT_DIR = os.path.abspath(os.path.join(os.path.dirname(__file__), "..", ".."))
if os.path.isdir(os.path.join(_ROOT_DIR, "alerts")) and _ROOT_DIR not in sys.path:
    sys.path.insert(0, _ROOT_DIR)

from alerts.notify import notify  # noqa: E402
from alerts.sender import AlertSendError  # noqa: E402
from alerts.voice import audio_key, get_audio_url  # noqa: E402


def _alerts_table():
    return get_table("ALERTS_TABLE", "FrostGuard-Alerts")


def _farms_table():
    return get_table("FARMS_TABLE", "FrostGuard-Farms")


def is_in_cooldown(farm, now=None):
    now_ts = int(time.time()) if now is None else int(now)
    last_at = int(farm.get("lastAlertAt") or 0)
    return (now_ts - last_at) < ALERT_COOLDOWN_SECONDS


def fresh_audio_url(item):
    key = item.get("audioKey")
    if not key:
        return ""
    return get_audio_url(key)


def send_alert(farm, result):
    payload = notify(farm, result)
    audio_url = payload.get("audioUrl") or ""
    key = audio_key(result, farm) if audio_url else ""

    now_ts = int(time.time())
    now_iso = datetime.now(IST).isoformat(timespec="seconds")
    item = {
        "farmId": farm["farmId"],
        "time": now_iso,
        "risk": result["risk"],
        "message": payload.get("message", ""),
    }
    if key:
        item["audioKey"] = key

    _alerts_table().put_item(Item=item)
    _farms_table().update_item(
        Key={"farmId": farm["farmId"]},
        UpdateExpression="SET lastAlertAt = :t",
        ExpressionAttributeValues={":t": now_ts},
    )
    return {
        "time": now_iso,
        "risk": result["risk"],
        "message": item["message"],
        "audioUrl": audio_url,
    }
