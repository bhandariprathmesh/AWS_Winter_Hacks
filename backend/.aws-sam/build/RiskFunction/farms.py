"""Lambda handler for POST /farms and GET /farms."""
import uuid
from db import get_method, get_owner_id, get_table, parse_body, response, to_ddb

VALID_CROPS = {"grape", "tomato", "onion"}
REQUIRED_FIELDS = ("name", "phone", "lat", "lon", "crop")


def _farms_table():
    return get_table("FARMS_TABLE", "FrostGuard-Farms")


def create_farm(body, owner_id):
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

    farm_id = uuid.uuid4().hex[:8]
    item = {
        "farmId": farm_id,
        "ownerId": owner_id,
        "name": str(body["name"]).strip(),
        "phone": str(body["phone"]).strip(),
        "lat": lat,
        "lon": lon,
        "crop": crop,
        "stage": str(body.get("stage") or "").strip(),
        "irrigation": str(body.get("irrigation") or "none").strip(),
        "language": str(body.get("language") or "en").strip(),
    }
    _farms_table().put_item(Item=to_ddb(item))
    return response(201, {"farmId": farm_id})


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
        return create_farm(body, owner_id)
    if method == "GET":
        return list_farms(owner_id)
    return response(405, {"error": f"Method not allowed: {method}"})
