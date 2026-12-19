from email.message import EmailMessage
import json
import os
import re


class AlertSendError(Exception):
    """Raised when sending an alert through an external channel fails."""


def _get_topic_arn() -> str:
    """Return configured SNS topic ARN or raise ValueError if missing."""
    topic_arn = os.environ.get("ALERT_TOPIC_ARN")
    if not topic_arn:
        raise ValueError("ALERT_TOPIC_ARN environment variable is not set")
    return topic_arn


def _get_sender_email() -> str:
    """Return validated sender email from SENDER_EMAIL or raise ValueError."""
    raw = os.environ.get("SENDER_EMAIL")
    if not isinstance(raw, str):
        raise ValueError("Invalid SENDER_EMAIL")
    sender = raw.strip()
    if not sender or "@" not in sender:
        raise ValueError("Invalid SENDER_EMAIL")
    return sender


def normalize_email(email: object) -> str:
    """Validate and normalize an email address, or raise ValueError."""
    if not isinstance(email, str):
        raise ValueError("Invalid email")
    cleaned = email.strip().lower()
    if not cleaned or "@" not in cleaned:
        raise ValueError("Invalid email")
    return cleaned


def normalize_phone(phone: object) -> str:
    """Validate and normalize an E.164/Indian phone number, or raise ValueError."""
    if not isinstance(phone, str):
        raise ValueError("Invalid phone")
    cleaned = phone.strip()
    for ch in (" ", "-", "(", ")"):
        cleaned = cleaned.replace(ch, "")

    if re.fullmatch(r"\+[1-9][0-9]{7,14}", cleaned):
        return cleaned
    if re.fullmatch(r"[6-9][0-9]{9}", cleaned):
        return f"+91{cleaned}"
    if re.fullmatch(r"91[0-9]{10}", cleaned):
        return f"+{cleaned}"
    raise ValueError("Invalid phone")


def _get_sns_client():
    import boto3

    return boto3.client("sns")


def _get_ses_client():
    import boto3

    return boto3.client("sesv2")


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


def send_sms(phone: str, message: str, sns=None) -> None:
    """Publish a transactional Frost Guard SMS alert directly to a phone via SNS."""
    normalized = normalize_phone(phone)

    client = _get_sns_client() if sns is None else sns
    try:
        client.publish(
            PhoneNumber=normalized,
            Message=message,
            MessageAttributes={
                "AWS.SNS.SMS.SMSType": {
                    "DataType": "String",
                    "StringValue": "Transactional",
                }
            },
        )
    except Exception as exc:
        raise AlertSendError(type(exc).__name__) from None


def send_ses(
    email: str, message: str, audio_bytes: bytes, simulated: bool, ses=None
) -> None:
    """Send a Frost Guard email alert via Amazon SES with optional MP3 attachment."""
    sender = _get_sender_email()
    recipient = normalize_email(email)
    subject = "TEST: Frost Guard alert" if simulated else "Frost Guard alert"
    body = (
        f"{message}\n\nHindi voice alert attached (frost-alert.mp3)."
        if audio_bytes
        else message
    )

    msg = EmailMessage()
    msg["From"] = sender
    msg["To"] = recipient
    msg["Subject"] = subject
    msg.set_content(body, charset="utf-8")
    if audio_bytes:
        msg.add_attachment(
            audio_bytes,
            maintype="audio",
            subtype="mpeg",
            filename="frost-alert.mp3",
        )

    client = _get_ses_client() if ses is None else ses
    try:
        client.send_email(
            FromEmailAddress=sender,
            Destination={"ToAddresses": [recipient]},
            Content={"Raw": {"Data": msg.as_bytes()}},
        )
    except Exception as exc:
        raise AlertSendError(type(exc).__name__) from None


def ensure_ses_identity(email: str, ses=None) -> str:
    """Request SES email identity verification for a farmer email address."""
    normalized = normalize_email(email)
    client = _get_ses_client() if ses is None else ses
    try:
        client.create_email_identity(EmailIdentity=normalized)
    except Exception as exc:
        response = getattr(exc, "response", None)
        error = response.get("Error") if isinstance(response, dict) else None
        code = error.get("Code") if isinstance(error, dict) else None
        if code == "AlreadyExistsException":
            return "exists"
        raise AlertSendError(type(exc).__name__) from None
    return "created"
