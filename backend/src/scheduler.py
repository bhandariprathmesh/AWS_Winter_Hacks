"""EventBridge scheduled job (every 30 min): assess farms and notify on HIGH/CRITICAL change."""
from alerts_service import send_alert
from db import get_table
from risk_service import assess_farm

ALERT_LEVELS = {"HIGH", "CRITICAL"}


def _farms_table():
    return get_table("FARMS_TABLE", "FrostGuard-Farms")


def lambda_handler(event=None, context=None):
    farms = _farms_table().scan().get("Items", [])
    checked = 0
    notified = 0

    for farm in farms:
        checked += 1
        result = assess_farm(farm, simulate=False)
        new_risk = result["risk"]
        prev_risk = farm.get("lastRisk")

        if new_risk != prev_risk:
            _farms_table().update_item(
                Key={"farmId": farm["farmId"]},
                UpdateExpression="SET lastRisk = :r",
                ExpressionAttributeValues={":r": new_risk},
            )
            if new_risk in ALERT_LEVELS:
                send_alert(farm, result)
                notified += 1

    return {"checked": checked, "notified": notified}
