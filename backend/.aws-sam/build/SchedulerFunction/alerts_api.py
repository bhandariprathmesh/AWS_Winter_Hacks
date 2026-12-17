"""Lambda handler for GET /farms/{id}/alerts and POST /farms/{id}/simulate."""
from boto3.dynamodb.conditions import Key
from alerts_service import send_alert
from db import get_method, get_table, response
from risk_service import assess_farm, get_farm


def _alerts_table():
    return get_table("ALERTS_TABLE", "FrostGuard-Alerts")


def list_alerts(farm_id):
    res = _alerts_table().query(
        KeyConditionExpression=Key("farmId").eq(farm_id),
        ScanIndexForward=False,
    )
    items = [
        {
            "time": it["time"],
            "risk": it["risk"],
            "message": it["message"],
            "audioUrl": it.get("audioUrl"),
        }
        for it in res.get("Items", [])
    ]
    return response(200, items)


def simulate_farm(farm_id):
    farm = get_farm(farm_id)
    if not farm:
        return response(404, {"error": f"Farm not found: {farm_id}"})
    result = assess_farm(farm, simulate=True)
    send_alert(farm, result)
    return response(200, result)


def lambda_handler(event, context=None):
    method = get_method(event)
    farm_id = (event.get("pathParameters") or {}).get("id")
    if not farm_id:
        return response(400, {"error": "Missing farm id"})

    if method == "GET":
        return list_alerts(farm_id)
    if method == "POST":
        return simulate_farm(farm_id)
    return response(405, {"error": f"Method not allowed: {method}"})
