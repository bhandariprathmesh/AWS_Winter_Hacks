"""Lambda handler for POST /farms and GET /farms."""
import logging
import os
import uuid

import alerts.sender
from db import get_method, get_owner_id, get_table, parse_body, response, to_ddb

logger = logging.getLogger(__name__)

VALID_CROPS = {"grape", "tomato", "onion"}
VALID_LANGUAGES = {"en", "hi", "mr"}
REQUIRED_FIELDS = ("name", "phone", "lat", "lon", "crop")


def _farms_table():
    return get_table("FARMS_TABLE", "FrostGuard-Farms")


def create_farm(body, owner_id):
    missing = [f for f in REQUIRED_FIELDS if body.get(f) in (None, "")]
    if missing:
        return response(400, {"error": f"Missing required fields: {', '.join(missing)}"})

    email_raw = body.get("email")
    email = email_raw.strip().lower() if isinstance(email_raw, str) else ""
    if not email or "@" not in email:
        return response(400, {"error": "Valid email required"})

    crop = str(body["crop"]).strip().lower()
    if crop not in VALID_CROPS:
        return response(400, {"error": f"Unsupported crop: {crop}"})

    try:
        lat = float(body["lat"])
        lon = float(body["lon"])
    except (TypeError, ValueError):
        return response(400, {"error": "lat and lon must be numbers"})

    lang_raw = body.get("language")
    language = lang_raw.strip().lower() if isinstance(lang_raw, str) else "en"
    if language not in VALID_LANGUAGES:
        language = "en"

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
        "language": language,
    }
    _farms_table().put_item(Item=to_ddb(item))

    channels = {
        part.strip().lower()
        for part in os.environ.get("ALERT_CHANNEL", "").split(",")
        if part.strip()
    }
    if "email" in channels:
        try:
            alerts.sender.subscribe_email(email)
        except Exception as exc:
            logger.warning("subscribe_failed error=%s", type(exc).__name__)

    return response(201, {"farmId": farm_id})


def list_farms(owner_id):
    res = _farms_table().scan()
    items = [
        {k: v for k, v in it.items() if k != "email"}
        for it in res.get("Items", [])
        if it.get("ownerId") == owner_id
    ]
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
        return create_farm(body, owner_id)
    if method == "GET":
        return list_farms(owner_id)
    return response(405, {"error": f"Method not allowed: {method}"})
