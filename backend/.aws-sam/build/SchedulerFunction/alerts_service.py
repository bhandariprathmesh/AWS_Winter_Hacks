"""Alert notification adapter (uses M4 alerts.notify when available, mock otherwise)."""
import os
import sys
from datetime import datetime, timedelta, timezone
from db import get_table

IST = timezone(timedelta(hours=5, minutes=30))

_ALERTS_DIR = os.path.abspath(os.path.join(os.path.dirname(__file__), "..", "..", "alerts"))
if os.path.isdir(_ALERTS_DIR) and _ALERTS_DIR not in sys.path:
    sys.path.insert(0, _ALERTS_DIR)

try:
    from notify import notify as _m4_notify  # type: ignore
except ImportError:
    _m4_notify = None


def _alerts_table():
    return get_table("ALERTS_TABLE", "FrostGuard-Alerts")


def _mock_notify(farm, result):
    window = f"{result.get('from')} to {result.get('to')}" if result.get("from") else "tonight"
    msg = (
        f"Frost Guard {result['risk']} alert for {farm.get('name', farm.get('farmId'))} "
        f"({result['crop']}): min {result['minTemp']}C ({window})."
    )
    return {"message": msg, "audioUrl": None}


def send_alert(farm, result):
    payload = _m4_notify(farm, result) if _m4_notify else _mock_notify(farm, result)
    now_iso = datetime.now(IST).isoformat(timespec="seconds")
    item = {
        "farmId": farm["farmId"],
        "time": now_iso,
        "risk": result["risk"],
        "message": payload.get("message", ""),
        "audioUrl": payload.get("audioUrl"),
    }
    _alerts_table().put_item(Item=item)
    return item
