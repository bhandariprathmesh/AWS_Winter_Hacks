"""Lambda handler for POST /farms and GET /farms."""
import logging
import os
import sys
import uuid
from db import get_method, get_owner_email, get_owner_id, get_table, parse_body, response, to_ddb

_ROOT_DIR = os.path.abspath(os.path.join(os.path.dirname(__file__), "..", ".."))
if os.path.isdir(os.path.join(_ROOT_DIR, "alerts")) and _ROOT_DIR not in sys.path:
    sys.path.insert(0, _ROOT_DIR)

from alerts.sender import ensure_ses_identity, subscribe_email  # noqa: E402

logger = logging.getLogger(__name__)

VALID_CROPS = {"grape", "tomato", "onion"}
REQUIRED_FIELDS = ("name", "phone", "lat", "lon", "crop")


def _farms_table():
    return get_table("FARMS_TABLE", "FrostGuard-Farms")


def _email_channels_active():
    raw = os.environ.get("ALERT_CHANNEL", "mock")
    parts = {p.strip().lower() for p in raw.split(",") if p.strip()}
    return parts & {"email", "ses"}


def create_farm(body, owner_id, fallback_email=""):
    missing = [f for f in REQUIRED_FIELDS if body.get(f) in (None, "")]
    if missing:
        return response(400, {"error": f"Missing required fields: {', '.join(missing)}"})

    crop = str(body["crop"]).strip().lower()
    if crop not in VALID_CROPS:
        return response(400, {"error": f"Unsupported crop: {crop}"})

    try:
        lat = float(body["lat"])
        lon = float(body["lon"])
    except (TypeError, ValueError):
        return response(400, {"error": "lat and lon must be numbers"})

    email = str(body.get("email") or "").strip().lower() or fallback_email
    active_email = _email_channels_active()
    if active_email and not email:
        return response(400, {"error": "Missing required field: email"})

    if "email" in active_email and email:
        try:
            subscribe_email(email)
        except ValueError:
            return response(400, {"error": "Invalid email address"})
        except Exception as exc:
            logger.warning("subscribe_failed error=%s", type(exc).__name__)

    farm_id = uuid.uuid4().hex[:8]
    item = {
        "farmId": farm_id,
        "ownerId": owner_id,
        "name": str(body["name"]).strip(),
        "phone": str(body["phone"]).strip(),
        "email": email,
        "lat": lat,
        "lon": lon,
        "crop": crop,
        "stage": str(body.get("stage") or "").strip(),
        "irrigation": str(body.get("irrigation") or "none").strip(),
        "language": str(body.get("language") or "en").strip(),
    }
    _farms_table().put_item(Item=to_ddb(item))

    email_verification = "skipped"
    if "ses" in active_email and email:
        try:
            email_verification = ensure_ses_identity(email)
        except Exception as exc:
            logger.warning("ses_verify_failed error=%s", type(exc).__name__)
            email_verification = "failed"

    return response(201, {"farmId": farm_id, "emailVerification": email_verification})


def list_farms(owner_id):
    res = _farms_table().scan()
    items = [it for it in res.get("Items", []) if it.get("ownerId") == owner_id]
    return response(200, items)


def lambda_handler(event, context=None):
    owner_id = get_owner_id(event)
    if not owner_id:
        return response(401, {"error": "Unauthorized"})

    method = get_method(event)
    if method == "POST":
        try:
            body = parse_body(event)
        except ValueError:
            return response(400, {"error": "Invalid JSON body"})
        return create_farm(body, owner_id, get_owner_email(event))
    if method == "GET":
        return list_farms(owner_id)
    return response(405, {"error": f"Method not allowed: {method}"})
