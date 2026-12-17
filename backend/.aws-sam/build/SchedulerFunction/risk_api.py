"""Lambda handler for GET /farms/{id}/risk."""
from db import get_method, get_owner_id, response
from risk_service import assess_farm, get_farm


def lambda_handler(event, context=None):
    if get_method(event) != "GET":
        return response(405, {"error": "Method not allowed"})

    owner_id = get_owner_id(event)
    if not owner_id:
        return response(401, {"error": "Unauthorized"})

    farm_id = (event.get("pathParameters") or {}).get("id")
    if not farm_id:
        return response(400, {"error": "Missing farm id"})

    farm = get_farm(farm_id)
    if not farm:
        return response(404, {"error": f"Farm not found: {farm_id}"})
    if farm.get("ownerId") != owner_id:
        return response(403, {"error": "Forbidden"})

    result = assess_farm(farm, simulate=False)
    return response(200, result)
