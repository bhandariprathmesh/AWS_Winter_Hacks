import os

AWS_REGION = "ap-south-1"


class AlertSendError(Exception):
    """Raised when sending an alert through an external channel fails."""


def _get_topic_arn() -> str:
    """Return configured SNS topic ARN or raise ValueError if missing."""
    topic_arn = os.environ.get("ALERT_TOPIC_ARN")
    if not topic_arn:
        raise ValueError("ALERT_TOPIC_ARN environment variable is not set")
    return topic_arn


def _get_sns_client():
    import boto3

    return boto3.client("sns", region_name=AWS_REGION)


def send_email(
    message: str, audio_url: str, simulated: bool, sns=None
) -> None:
    """Publish a Frost Guard email alert via SNS."""
    topic_arn = _get_topic_arn()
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
        )
    except Exception as exc:
        raise AlertSendError(type(exc).__name__) from None
