"""Lambda handler for GET /farms/{id}/alerts and POST /farms/{id}/simulate."""
import logging
from boto3.dynamodb.conditions import Key
from alerts_service import fresh_audio_url, is_in_cooldown, send_alert
from db import get_method, get_owner_id, get_table, response
from risk_service import assess_farm, get_farm

logger = logging.getLogger(__name__)


def _alerts_table():
    return get_table("ALERTS_TABLE", "FrostGuard-Alerts")


def list_alerts(farm_id):
    res = _alerts_table().query(
        KeyConditionExpression=Key("farmId").eq(farm_id),
        ScanIndexForward=False,
    )
    items = []
    for it in res.get("Items", []):
        audio_url = None
        if it.get("audioKey"):
            try:
                audio_url = fresh_audio_url(it) or None
            except Exception as exc:
                logger.warning("audio_url_failed error=%s", type(exc).__name__)
                audio_url = None
        items.append(
            {
                "time": it["time"],
                "risk": it["risk"],
                "message": it["message"],
                "audioUrl": audio_url,
            }
        )
    return response(200, items)


def simulate_farm(farm):
    if is_in_cooldown(farm):
        return response(429, {"error": "Alert cooldown active; please wait a few minutes"})
    result = assess_farm(farm, simulate=True)
    try:
        send_alert(farm, result)
    except Exception as exc:
        logger.error(
            "send_failed farmId=%s error=%s",
            farm.get("farmId"),
            type(exc).__name__,
        )
    return response(200, result)


def lambda_handler(event, context=None):
    owner_id = get_owner_id(event)
    if not owner_id:
        return response(401, {"error": "Unauthorized"})

    method = get_method(event)
    if method not in ("GET", "POST"):
        return response(405, {"error": f"Method not allowed: {method}"})

    farm_id = (event.get("pathParameters") or {}).get("id")
    if not farm_id:
        return response(400, {"error": "Missing farm id"})

    farm = get_farm(farm_id)
    if not farm:
        return response(404, {"error": f"Farm not found: {farm_id}"})
    if farm.get("ownerId") != owner_id:
        return response(403, {"error": "Forbidden"})

    if method == "GET":
        return list_alerts(farm_id)
    return simulate_farm(farm)
