"""Alert notification adapter using the alerts package."""
from datetime import datetime, timedelta, timezone

from alerts.notify import notify
from alerts.voice import audio_key
from db import get_table

IST = timezone(timedelta(hours=5, minutes=30))


def _alerts_table():
    return get_table("ALERTS_TABLE", "FrostGuard-Alerts")


def send_alert(farm, result):
    payload = notify(farm, result)
    now_iso = datetime.now(IST).isoformat(timespec="seconds")
    item = {
        "farmId": farm["farmId"],
        "time": now_iso,
        "risk": result["risk"],
        "message": payload.get("message", ""),
    }
    if payload.get("audioUrl"):
        item["audioKey"] = audio_key(result)
    _alerts_table().put_item(Item=item)
    return item
