"""EventBridge evening job: assess all farms and notify on HIGH/CRITICAL change."""
from alerts_service import AlertSendError, is_in_cooldown, send_alert
from db import get_table
from risk_service import assess_farm

ALERT_LEVELS = {"HIGH", "CRITICAL"}


def _farms_table():
    return get_table("FARMS_TABLE", "FrostGuard-Farms")


def lambda_handler(event=None, context=None):
    farms = _farms_table().scan().get("Items", [])
    checked = 0
    notified = 0
    failed = 0

    for farm in farms:
        checked += 1
        result = assess_farm(farm, simulate=False)
        new_risk = result["risk"]
        prev_risk = farm.get("lastRisk")

        if new_risk == prev_risk:
            continue

        if new_risk in ALERT_LEVELS:
            if is_in_cooldown(farm):
                continue
            try:
                send_alert(farm, result)
                notified += 1
            except AlertSendError:
                failed += 1
                continue

        _farms_table().update_item(
            Key={"farmId": farm["farmId"]},
            UpdateExpression="SET lastRisk = :r",
            ExpressionAttributeValues={":r": new_risk},
        )

    return {"checked": checked, "notified": notified, "failed": failed}
