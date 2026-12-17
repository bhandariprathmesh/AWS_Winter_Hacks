import logging
import os
import sys

from alerts.messages import build_message, resolve_language
from alerts.mock_data import MOCK_FARM, MOCK_RESULT
from alerts.voice import make_audio

logger = logging.getLogger(__name__)


def notify(farm: dict, result: dict) -> dict:
    """Build and dispatch an alert according to ALERT_CHANNEL and AUDIO_MODE."""
    channel = os.environ.get("ALERT_CHANNEL", "mock")
    if channel != "mock":
        raise ValueError(f"Unsupported ALERT_CHANNEL: {channel!r}")

    audio_mode = os.environ.get("AUDIO_MODE", "mock")
    if audio_mode not in ("mock", "aws"):
        raise ValueError(f"Unsupported AUDIO_MODE: {audio_mode!r}")

    message = build_message(farm, result)
    lang = resolve_language(farm)
    farm_id = result.get("farmId")
    risk = result.get("risk")

    if risk == "LOW" and not result.get("simulated"):
        logger.info(
            "skipped farmId=%s risk=%s language=%s channel=%s",
            farm_id,
            risk,
            lang,
            channel,
        )
        return {"message": message, "audioUrl": ""}

    audio_url = ""
    if audio_mode == "aws":
        try:
            audio_url = make_audio(result)
        except ValueError:
            raise
        except Exception as exc:
            logger.warning(
                "audio_failed farmId=%s error=%s",
                farm_id,
                type(exc).__name__,
            )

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
