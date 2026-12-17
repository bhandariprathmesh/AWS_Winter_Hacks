import copy
import io
import json
import logging
import sys
import types
import pytest

from alerts.mock_data import MOCK_FARM, MOCK_RESULT
from alerts.notify import notify
from alerts.sender import AlertSendError, send_email, subscribe_email


class FakeSNS:
    def __init__(self, error=None):
        self.error = error
        self.calls = []
        self.subscribe_calls = []

    def publish(self, **kwargs):
        self.calls.append(kwargs)
        if self.error is not None:
            raise self.error
        return {"MessageId": "msg-123"}

    def subscribe(self, **kwargs):
        self.subscribe_calls.append(kwargs)
        if self.error is not None:
            raise self.error
        return {"SubscriptionArn": "pending confirmation"}


class FakePolly:
    def __init__(self, error=None):
        self.error = error
        self.calls = []

    def synthesize_speech(self, **kwargs):
        self.calls.append(kwargs)
        if self.error is not None:
            raise self.error
        return {"AudioStream": io.BytesIO(b"mp3")}


class FakeS3:
    def __init__(self, url="https://bucket.s3.ap-south-1.amazonaws.com/audio.mp3"):
        self.url = url
        self.put_calls = []
        self.presign_calls = []

    def put_object(self, **kwargs):
        self.put_calls.append(kwargs)
        return {}

    def generate_presigned_url(self, client_method, Params=None, ExpiresIn=None):
        self.presign_calls.append((client_method, Params, ExpiresIn))
        return self.url


def test_subscribe_email_exact_arguments_and_normalization(monkeypatch):
    monkeypatch.setenv("ALERT_TOPIC_ARN", "arn:aws:sns:ap-south-1:123:frost-topic")
    sns = FakeSNS()

    subscribe_email("  Farmer@Example.COM  ", sns=sns)

    assert sns.subscribe_calls == [
        {
            "TopicArn": "arn:aws:sns:ap-south-1:123:frost-topic",
            "Protocol": "email",
            "Endpoint": "farmer@example.com",
            "Attributes": {
                "FilterPolicy": json.dumps({"email": ["farmer@example.com"]})
            },
        }
    ]


def test_subscribe_email_lazy_boto3_and_error(monkeypatch):
    monkeypatch.setenv("ALERT_TOPIC_ARN", "arn:aws:sns:ap-south-1:123:frost-topic")
    sns = FakeSNS()
    client_calls = []
    fake_boto3 = types.ModuleType("boto3")

    def fake_client(service, **kwargs):
        client_calls.append((service, kwargs))
        return sns

    fake_boto3.client = fake_client
    monkeypatch.setitem(sys.modules, "boto3", fake_boto3)

    subscribe_email("farmer@example.com")

    assert client_calls == [("sns", {})]
    assert len(sns.subscribe_calls) == 1

    bad_sns = FakeSNS(error=RuntimeError("subscribe-secret"))
    with pytest.raises(AlertSendError) as exc_info:
        subscribe_email("farmer@example.com", sns=bad_sns)
    assert str(exc_info.value) == "RuntimeError"
    assert exc_info.value.__cause__ is None
    assert exc_info.value.__suppress_context__ is True


@pytest.mark.parametrize(
    "simulated,expected_subject",
    [
        (False, "Frost Guard alert"),
        (True, "TEST: Frost Guard alert"),
    ],
)
def test_send_email_exact_publish_arguments(monkeypatch, simulated, expected_subject):
    monkeypatch.setenv("ALERT_TOPIC_ARN", "arn:aws:sns:ap-south-1:123:frost-topic")
    sns = FakeSNS()

    send_email("Frost message", "", simulated, "  Farmer@Example.COM ", sns=sns)

    assert sns.calls == [
        {
            "TopicArn": "arn:aws:sns:ap-south-1:123:frost-topic",
            "Subject": expected_subject,
            "Message": "Frost message",
            "MessageAttributes": {
                "email": {"DataType": "String", "StringValue": "farmer@example.com"}
            },
        }
    ]


def test_send_email_with_audio_link(monkeypatch):
    monkeypatch.setenv("ALERT_TOPIC_ARN", "arn:aws:sns:ap-south-1:123:frost-topic")
    sns = FakeSNS()
    audio_url = "https://bucket.s3.ap-south-1.amazonaws.com/audio/demo-1/abc.mp3"

    send_email("Frost message", audio_url, False, "farmer@example.com", sns=sns)

    assert sns.calls == [
        {
            "TopicArn": "arn:aws:sns:ap-south-1:123:frost-topic",
            "Subject": "Frost Guard alert",
            "Message": (
                "Frost message\n\n"
                f"Hindi audio (link expires in 1 hour): {audio_url}"
            ),
            "MessageAttributes": {
                "email": {"DataType": "String", "StringValue": "farmer@example.com"}
            },
        }
    ]


def test_send_email_lazy_boto3_client_region(monkeypatch):
    monkeypatch.setenv("ALERT_TOPIC_ARN", "arn:aws:sns:ap-south-1:123:frost-topic")
    sns = FakeSNS()
    client_calls = []
    fake_boto3 = types.ModuleType("boto3")

    def fake_client(service, **kwargs):
        client_calls.append((service, kwargs))
        return sns

    fake_boto3.client = fake_client
    monkeypatch.setitem(sys.modules, "boto3", fake_boto3)

    send_email("Frost message", "", False, "farmer@example.com")

    assert client_calls == [("sns", {})]
    assert len(sns.calls) == 1


@pytest.mark.parametrize("bad_email", ["__missing__", None, "", "   ", "no-at-sign", 123])
def test_invalid_email_raises_before_aws_clients(monkeypatch, bad_email):
    monkeypatch.setenv("ALERT_CHANNEL", "email")
    monkeypatch.setenv("ALERT_TOPIC_ARN", "arn:aws:sns:ap-south-1:123:frost-topic")
    monkeypatch.setenv("AUDIO_MODE", "aws")
    monkeypatch.setenv("AUDIO_BUCKET", "frost-guard-audio")

    polly = FakePolly()
    s3 = FakeS3()
    sns = FakeSNS()
    monkeypatch.setattr("alerts.voice._get_polly_client", lambda: polly)
    monkeypatch.setattr("alerts.voice._get_s3_client", lambda: s3)
    monkeypatch.setattr("alerts.sender._get_sns_client", lambda: sns)

    if bad_email != "__missing__":
        with pytest.raises(ValueError):
            subscribe_email(bad_email, sns=sns)
        with pytest.raises(ValueError):
            send_email("Frost message", "", False, bad_email, sns=sns)

    farm = copy.deepcopy(MOCK_FARM)
    if bad_email == "__missing__":
        farm.pop("email", None)
    else:
        farm["email"] = bad_email

    with pytest.raises(ValueError):
        notify(farm, copy.deepcopy(MOCK_RESULT))

    assert polly.calls == []
    assert s3.put_calls == []
    assert sns.calls == []
    assert sns.subscribe_calls == []


@pytest.mark.parametrize("topic_arn", [None, ""])
def test_missing_topic_arn_raises_and_calls_no_aws_client(monkeypatch, topic_arn):
    if topic_arn is None:
        monkeypatch.delenv("ALERT_TOPIC_ARN", raising=False)
    else:
        monkeypatch.setenv("ALERT_TOPIC_ARN", topic_arn)

    polly = FakePolly()
    s3 = FakeS3()
    sns = FakeSNS()
    monkeypatch.setattr("alerts.voice._get_polly_client", lambda: polly)
    monkeypatch.setattr("alerts.voice._get_s3_client", lambda: s3)
    monkeypatch.setattr("alerts.sender._get_sns_client", lambda: sns)

    with pytest.raises(ValueError):
        subscribe_email("farmer@example.com", sns=sns)

    with pytest.raises(ValueError):
        send_email("Frost message", "", False, "farmer@example.com", sns=sns)

    monkeypatch.setenv("ALERT_CHANNEL", "email")
    monkeypatch.setenv("AUDIO_MODE", "aws")
    monkeypatch.setenv("AUDIO_BUCKET", "frost-guard-audio")
    with pytest.raises(ValueError):
        notify(copy.deepcopy(MOCK_FARM), copy.deepcopy(MOCK_RESULT))

    assert polly.calls == []
    assert s3.put_calls == []
    assert sns.calls == []
    assert sns.subscribe_calls == []


def test_publish_failure_raises_alert_send_error_and_logs_no_sent(monkeypatch, caplog):
    monkeypatch.setenv("ALERT_CHANNEL", "email")
    monkeypatch.setenv("ALERT_TOPIC_ARN", "arn:aws:sns:ap-south-1:123:frost-topic")
    sns = FakeSNS(error=RuntimeError("sensitive-sns-error"))
    monkeypatch.setattr("alerts.sender._get_sns_client", lambda: sns)

    with pytest.raises(AlertSendError) as direct_exc:
        send_email("Frost message", "", False, "farmer@example.com", sns=sns)
    assert str(direct_exc.value) == "RuntimeError"
    assert direct_exc.value.__cause__ is None
    assert direct_exc.value.__suppress_context__ is True

    farm = copy.deepcopy(MOCK_FARM)
    farm["name"] = "Savitri Deshmukh"
    farm["phone"] = "+919876543210"
    farm["email"] = "Savitri@Example.com"
    result = copy.deepcopy(MOCK_RESULT)

    with caplog.at_level(logging.INFO, logger="alerts.notify"):
        with pytest.raises(AlertSendError):
            notify(farm, result)

    assert "sent" not in caplog.text
    assert "demo-1" in caplog.text
    assert "AlertSendError" in caplog.text
    assert "sensitive-sns-error" not in caplog.text
    assert farm["phone"] not in caplog.text
    assert farm["name"] not in caplog.text
    assert "Savitri@Example.com" not in caplog.text
    assert "savitri@example.com" not in caplog.text


def test_audio_failure_still_sends_email_without_link(monkeypatch, caplog):
    monkeypatch.setenv("ALERT_CHANNEL", "email")
    monkeypatch.setenv("ALERT_TOPIC_ARN", "arn:aws:sns:ap-south-1:123:frost-topic")
    monkeypatch.setenv("AUDIO_MODE", "aws")
    monkeypatch.setenv("AUDIO_BUCKET", "frost-guard-audio")

    polly = FakePolly(error=RuntimeError("polly-down"))
    s3 = FakeS3()
    sns = FakeSNS()
    monkeypatch.setattr("alerts.voice._get_polly_client", lambda: polly)
    monkeypatch.setattr("alerts.voice._get_s3_client", lambda: s3)
    monkeypatch.setattr("alerts.sender._get_sns_client", lambda: sns)

    farm = copy.deepcopy(MOCK_FARM)
    result = copy.deepcopy(MOCK_RESULT)

    with caplog.at_level(logging.INFO, logger="alerts.notify"):
        out = notify(farm, result)

    expected_msg = "Frost Guard: HIGH cold risk for your grape. Min 6.2C, 02:00-07:00. Prepare crop protection this evening."
    assert out == {"message": expected_msg, "audioUrl": ""}
    assert sns.calls == [
        {
            "TopicArn": "arn:aws:sns:ap-south-1:123:frost-topic",
            "Subject": "Frost Guard alert",
            "Message": expected_msg,
            "MessageAttributes": {
                "email": {"DataType": "String", "StringValue": "farmer@example.com"}
            },
        }
    ]
    assert "sent" in caplog.text
    assert "farmer@example.com" not in caplog.text


def test_email_with_audio_success_and_logs_no_pii_or_audio_link(monkeypatch, caplog):
    monkeypatch.setenv("ALERT_CHANNEL", "email")
    monkeypatch.setenv("ALERT_TOPIC_ARN", "arn:aws:sns:ap-south-1:123:frost-topic")
    monkeypatch.setenv("AUDIO_MODE", "aws")
    monkeypatch.setenv("AUDIO_BUCKET", "frost-guard-audio")

    audio_url = "https://frost-guard-audio.s3.ap-south-1.amazonaws.com/signed-url"
    polly = FakePolly()
    s3 = FakeS3(url=audio_url)
    sns = FakeSNS()
    monkeypatch.setattr("alerts.voice._get_polly_client", lambda: polly)
    monkeypatch.setattr("alerts.voice._get_s3_client", lambda: s3)
    monkeypatch.setattr("alerts.sender._get_sns_client", lambda: sns)

    farm = copy.deepcopy(MOCK_FARM)
    farm["name"] = "Savitri Deshmukh"
    farm["phone"] = "+919876543210"
    farm["email"] = "  Savitri@Example.COM "
    result = copy.deepcopy(MOCK_RESULT)

    with caplog.at_level(logging.INFO, logger="alerts.notify"):
        out = notify(farm, result)

    expected_msg = "Frost Guard: HIGH cold risk for your grape. Min 6.2C, 02:00-07:00. Prepare crop protection this evening."
    assert out == {"message": expected_msg, "audioUrl": audio_url}
    assert sns.calls == [
        {
            "TopicArn": "arn:aws:sns:ap-south-1:123:frost-topic",
            "Subject": "Frost Guard alert",
            "Message": (
                f"{expected_msg}\n\n"
                f"Hindi audio (link expires in 1 hour): {audio_url}"
            ),
            "MessageAttributes": {
                "email": {"DataType": "String", "StringValue": "savitri@example.com"}
            },
        }
    ]
    assert "sent" in caplog.text
    assert farm["phone"] not in caplog.text
    assert farm["name"] not in caplog.text
    assert "Savitri@Example.COM" not in caplog.text
    assert "savitri@example.com" not in caplog.text
    assert audio_url not in caplog.text


def test_low_risk_never_publishes_and_needs_no_email(monkeypatch, caplog):
    monkeypatch.setenv("ALERT_CHANNEL", "email")
    monkeypatch.setenv("ALERT_TOPIC_ARN", "arn:aws:sns:ap-south-1:123:frost-topic")
    sns = FakeSNS()
    monkeypatch.setattr("alerts.sender._get_sns_client", lambda: sns)

    farm = copy.deepcopy(MOCK_FARM)
    farm.pop("email", None)
    result = copy.deepcopy(MOCK_RESULT)
    result["risk"] = "LOW"
    result["simulated"] = False

    with caplog.at_level(logging.INFO, logger="alerts.notify"):
        out = notify(farm, result)

    assert out["audioUrl"] == ""
    assert sns.calls == []
    assert "skipped" in caplog.text
    assert "sent" not in caplog.text


@pytest.mark.parametrize("channel", ["mock", None])
def test_mock_channel_never_publishes(monkeypatch, channel):
    if channel is None:
        monkeypatch.delenv("ALERT_CHANNEL", raising=False)
    else:
        monkeypatch.setenv("ALERT_CHANNEL", channel)

    sns = FakeSNS()
    monkeypatch.setattr("alerts.sender._get_sns_client", lambda: sns)

    out = notify(copy.deepcopy(MOCK_FARM), copy.deepcopy(MOCK_RESULT))

    assert out["audioUrl"] == ""
    assert sns.calls == []
