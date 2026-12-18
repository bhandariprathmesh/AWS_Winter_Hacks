import json
import os


class AlertSendError(Exception):
    """Raised when sending an alert through an external channel fails."""


def _get_topic_arn() -> str:
    """Return configured SNS topic ARN or raise ValueError if missing."""
    topic_arn = os.environ.get("ALERT_TOPIC_ARN")
    if not topic_arn:
        raise ValueError("ALERT_TOPIC_ARN environment variable is not set")
    return topic_arn


def normalize_email(email: object) -> str:
    """Validate and normalize an email address, or raise ValueError."""
    if not isinstance(email, str):
        raise ValueError("Invalid email")
    cleaned = email.strip().lower()
    if not cleaned or "@" not in cleaned:
        raise ValueError("Invalid email")
    return cleaned


def _get_sns_client():
    import boto3

    return boto3.client("sns")


def subscribe_email(email: str, sns=None) -> None:
    """Subscribe a farmer email to ALERT_TOPIC_ARN with an email filter policy."""
    topic_arn = _get_topic_arn()
    normalized = normalize_email(email)

    client = _get_sns_client() if sns is None else sns
    try:
        client.subscribe(
            TopicArn=topic_arn,
            Protocol="email",
            Endpoint=normalized,
            Attributes={"FilterPolicy": json.dumps({"email": [normalized]})},
        )
    except Exception as exc:
        raise AlertSendError(type(exc).__name__) from None


def send_email(
    message: str, audio_url: str, simulated: bool, email: str, sns=None
) -> None:
    """Publish a Frost Guard email alert via SNS targeted to one email."""
    topic_arn = _get_topic_arn()
    normalized = normalize_email(email)
    subject = "TEST: Frost Guard alert" if simulated else "Frost Guard alert"
    body = (
        f"{message}\n\nHindi audio (link expires in 1 hour): {audio_url}"
        if audio_url
        else message
    )

    client = _get_sns_client() if sns is None else sns
    try:
        client.publish(
            TopicArn=topic_arn,
            Subject=subject,
            Message=body,
            MessageAttributes={
                "email": {"DataType": "String", "StringValue": normalized}
            },
        )
    except Exception as exc:
        raise AlertSendError(type(exc).__name__) from None
