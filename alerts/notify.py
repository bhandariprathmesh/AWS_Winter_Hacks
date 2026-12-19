import logging
import os
import sys

from alerts.messages import build_message, resolve_language
from alerts.mock_data import MOCK_FARM, MOCK_RESULT
from alerts.sender import (
    AlertSendError,
    _get_sender_email,
    _get_topic_arn,
    normalize_email,
    normalize_phone,
    send_email,
    send_ses,
    send_sms,
)
from alerts.voice import _get_audio_bucket, get_audio_bytes, make_audio

logger = logging.getLogger(__name__)

ALLOWED_CHANNELS = ("mock", "email", "ses", "sms")


def _parse_channels(raw: str) -> list[str]:
    """Parse comma-separated ALERT_CHANNEL preserving order and uniqueness."""
    channels: list[str] = []
    seen: set[str] = set()
    for part in raw.split(","):
        ch = part.strip().lower()
        if not ch:
            raise ValueError(f"Empty entry in ALERT_CHANNEL: {raw!r}")
        if ch not in ALLOWED_CHANNELS:
            raise ValueError(f"Unsupported ALERT_CHANNEL: {ch!r}")
        if ch not in seen:
            seen.add(ch)
            channels.append(ch)
    if "mock" in seen and len(channels) > 1:
        raise ValueError("ALERT_CHANNEL 'mock' cannot be combined with other channels")
    return channels


def notify(farm: dict, result: dict) -> dict:
    """Build and dispatch an alert according to ALERT_CHANNEL and AUDIO_MODE."""
    channels = _parse_channels(os.environ.get("ALERT_CHANNEL", "mock"))

    audio_mode = os.environ.get("AUDIO_MODE", "mock")
    if audio_mode not in ("mock", "aws"):
        raise ValueError(f"Unsupported AUDIO_MODE: {audio_mode!r}")

    if "email" in channels:
        _get_topic_arn()
    if "ses" in channels:
        _get_sender_email()
    if audio_mode == "aws":
        _get_audio_bucket()

    message = build_message(farm, result)
    lang = resolve_language(farm)
    farm_id = result.get("farmId")
    risk = result.get("risk")
    simulated = bool(result.get("simulated"))

    if risk == "LOW" and not simulated:
        logger.info(
            "skipped farmId=%s risk=%s language=%s channels=%s",
            farm_id,
            risk,
            lang,
            ",".join(channels),
        )
        return {"message": message, "audioUrl": ""}

    email = ""
    if "email" in channels or "ses" in channels:
        email = normalize_email(farm.get("email"))

    phone = ""
    if "sms" in channels:
        phone = normalize_phone(farm.get("phone"))

    audio_url = ""
    audio_bytes = b""
    if audio_mode == "aws":
        try:
            audio_url = make_audio(result, farm=farm)
            if "ses" in channels:
                audio_bytes = get_audio_bytes(result, farm=farm)
        except ValueError:
            raise
        except Exception as exc:
            logger.warning(
                "audio_failed farmId=%s error=%s",
                farm_id,
                type(exc).__name__,
            )
            audio_bytes = b""

    if channels == ["mock"]:
        logger.info(
            "sent farmId=%s risk=%s language=%s channels=mock message=%s",
            farm_id,
            risk,
            lang,
            message,
        )
        return {"message": message, "audioUrl": audio_url}

    succeeded: list[str] = []
    last_error: AlertSendError | None = None
    for ch in channels:
        try:
            if ch == "email":
                send_email(message, audio_url, simulated, email)
            elif ch == "ses":
                send_ses(email, message, audio_bytes, simulated)
            elif ch == "sms":
                send_sms(phone, message)
            succeeded.append(ch)
        except AlertSendError as exc:
            logger.error(
                "send_failed farmId=%s channel=%s error=%s",
                farm_id,
                ch,
                type(exc).__name__,
            )
            last_error = exc

    if not succeeded:
        assert last_error is not None
        raise last_error

    logger.info(
        "sent farmId=%s risk=%s language=%s channels=%s message=%s",
        farm_id,
        risk,
        lang,
        ",".join(succeeded),
        message,
    )
    return {"message": message, "audioUrl": audio_url}


def _demo() -> None:
    if hasattr(sys.stdout, "reconfigure"):
        sys.stdout.reconfigure(encoding="utf-8")
    for lang in ("en", "hi", "mr"):
        farm = {**MOCK_FARM, "language": lang}
        out = notify(farm, {**MOCK_RESULT})
        msg = out["message"]
        print(f"[{lang}] ({len(msg)} chars): {msg}")


if __name__ == "__main__":
    _demo()
