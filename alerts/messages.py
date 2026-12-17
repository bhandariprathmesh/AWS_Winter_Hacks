from datetime import datetime, timedelta, timezone
import math

IST = timezone(timedelta(hours=5, minutes=30))

TEMPLATES = {
    "en": "Frost Guard: {risk} cold risk for your {crop}. Min {temp}C, {start}-{end}. {action}",
    "hi": "Frost Guard: {crop} पर ठंड का {risk} खतरा। न्यूनतम {temp}°C, {start}-{end}। {action}",
    "mr": "Frost Guard: {crop} पिकाला थंडीचा {risk} धोका. किमान {temp}°C, {start}-{end}. {action}",
}

TEST_PREFIX = {
    "en": "TEST: ",
    "hi": "टेस्ट: ",
    "mr": "चाचणी: ",
}

RISK_WORDS = {
    "en": {
        "LOW": "LOW",
        "MODERATE": "MODERATE",
        "HIGH": "HIGH",
        "CRITICAL": "CRITICAL",
    },
    "hi": {
        "LOW": "कम",
        "MODERATE": "मध्यम",
        "HIGH": "अधिक",
        "CRITICAL": "गंभीर",
    },
    "mr": {
        "LOW": "कमी",
        "MODERATE": "मध्यम",
        "HIGH": "जास्त",
        "CRITICAL": "गंभीर",
    },
}

CROPS = {
    "en": {
        "grape": "grape",
        "onion": "onion",
        "tomato": "tomato",
    },
    "hi": {
        "grape": "अंगूर",
        "onion": "प्याज",
        "tomato": "टमाटर",
    },
    "mr": {
        "grape": "द्राक्ष",
        "onion": "कांदा",
        "tomato": "टोमॅटो",
    },
}

ACTIONS = {
    "en": {
        "LOW": "No action needed tonight.",
        "MODERATE": "Check your farm tonight.",
        "HIGH": "Prepare crop protection this evening.",
        "CRITICAL": "Act now to protect your crop.",
    },
    "hi": {
        "LOW": "आज रात कुछ करने की जरूरत नहीं।",
        "MODERATE": "आज रात खेत पर नज़र रखें।",
        "HIGH": "आज शाम फसल बचाव की तैयारी करें।",
        "CRITICAL": "फसल बचाने के लिए तुरंत कदम उठाएं।",
    },
    "mr": {
        "LOW": "आज रात्री काही करण्याची गरज नाही.",
        "MODERATE": "आज रात्री शेतावर लक्ष ठेवा.",
        "HIGH": "आज संध्याकाळी पीक संरक्षणाची तयारी करा.",
        "CRITICAL": "पीक वाचवण्यासाठी त्वरित उपाय करा.",
    },
}


def resolve_language(farm: dict) -> str:
    """Return a supported language code from farm, defaulting to 'en'."""
    lang = farm.get("language")
    if isinstance(lang, str) and lang in TEMPLATES:
        return lang
    return "en"


def _format_time(value: object) -> str | None:
    """Parse an ISO 8601 timestamp and return HH:MM in IST, or None if invalid."""
    if not isinstance(value, str) or not value.strip():
        return None
    try:
        dt = datetime.fromisoformat(value)
    except ValueError:
        return None
    if dt.tzinfo is None:
        dt = dt.replace(tzinfo=IST)
    else:
        dt = dt.astimezone(IST)
    return dt.strftime("%H:%M")


def build_message(farm: dict, result: dict) -> str:
    """Build a localized Frost Guard alert message without side effects."""
    lang = resolve_language(farm)

    crop = result.get("crop")
    if not isinstance(crop, str) or crop not in CROPS[lang]:
        raise ValueError(f"Unknown crop: {crop!r}")

    risk = result.get("risk")
    if not isinstance(risk, str) or risk not in RISK_WORDS[lang]:
        raise ValueError(f"Unknown risk: {risk!r}")

    min_temp = result.get("minTemp")
    if (
        isinstance(min_temp, bool)
        or not isinstance(min_temp, (int, float))
        or math.isnan(min_temp)
        or math.isinf(min_temp)
    ):
        raise ValueError(f"Invalid minTemp: {min_temp!r}")

    start = _format_time(result.get("from"))
    end = _format_time(result.get("to"))

    template = TEMPLATES[lang]
    if start is None or end is None:
        template = template.replace(", {start}-{end}", "")
        start = ""
        end = ""

    message = template.format(
        risk=RISK_WORDS[lang][risk],
        crop=CROPS[lang][crop],
        temp=f"{min_temp:.1f}",
        start=start,
        end=end,
        action=ACTIONS[lang][risk],
    )

    if result.get("simulated"):
        message = TEST_PREFIX[lang] + message

    return message
