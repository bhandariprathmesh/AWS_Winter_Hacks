"""EventBridge evening job: assess all farms and notify on HIGH/CRITICAL change."""
import logging

from alerts_service import AlertSendError, is_in_cooldown, send_alert
from db import get_table
from risk_service import assess_farm

logger = logging.getLogger(__name__)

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
        try:
            result = assess_farm(farm, simulate=False)
            new_risk = result["risk"]
            prev_risk = farm.get("lastRisk")

            if new_risk == prev_risk:
                continue

            if new_risk in ALERT_LEVELS:
                if is_in_cooldown(farm):
                    continue
                send_alert(farm, result)
                notified += 1

            _farms_table().update_item(
                Key={"farmId": farm["farmId"]},
                UpdateExpression="SET lastRisk = :r",
                ExpressionAttributeValues={":r": new_risk},
            )
        except Exception as exc:
            failed += 1
            logger.error(
                "scheduler_farm_failed farmId=%s error=%s",
                farm.get("farmId"),
                type(exc).__name__,
            )

    return {"checked": checked, "notified": notified, "failed": failed}
