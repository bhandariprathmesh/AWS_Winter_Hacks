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
    send_email,
    send_ses,
)
from alerts.voice import _get_audio_bucket, get_audio_bytes, make_audio

logger = logging.getLogger(__name__)


def notify(farm: dict, result: dict) -> dict:
    """Build and dispatch an alert according to ALERT_CHANNEL and AUDIO_MODE."""
    channel = os.environ.get("ALERT_CHANNEL", "mock")
    if channel not in ("mock", "email", "ses"):
        raise ValueError(f"Unsupported ALERT_CHANNEL: {channel!r}")

    audio_mode = os.environ.get("AUDIO_MODE", "mock")
    if audio_mode not in ("mock", "aws"):
        raise ValueError(f"Unsupported AUDIO_MODE: {audio_mode!r}")

    if channel == "email":
        _get_topic_arn()
    if channel == "ses":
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
            "skipped farmId=%s risk=%s language=%s channel=%s",
            farm_id,
            risk,
            lang,
            channel,
        )
        return {"message": message, "audioUrl": ""}

    email = ""
    if channel in ("email", "ses"):
        email = normalize_email(farm.get("email"))

    audio_url = ""
    audio_bytes = b""
    if audio_mode == "aws":
        try:
            audio_url = make_audio(result)
            if channel == "ses":
                audio_bytes = get_audio_bytes(result)
        except ValueError:
            raise
        except Exception as exc:
            logger.warning(
                "audio_failed farmId=%s error=%s",
                farm_id,
                type(exc).__name__,
            )
            audio_bytes = b""

    if channel in ("email", "ses"):
        try:
            if channel == "email":
                send_email(message, audio_url, simulated, email)
            else:
                send_ses(email, message, audio_bytes, simulated)
        except AlertSendError as exc:
            logger.error(
                "send_failed farmId=%s error=%s",
                farm_id,
                type(exc).__name__,
            )
            raise

    logger.info(
        "sent farmId=%s risk=%s language=%s channel=%s message=%s",
        farm_id,
        risk,
        lang,
        channel,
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
