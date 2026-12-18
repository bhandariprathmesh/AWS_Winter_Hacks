import copy
import io
import logging
import sys
import types
import pytest

from alerts.mock_data import MOCK_FARM, MOCK_RESULT
from alerts.notify import notify
from alerts.sender import AlertSendError, normalize_phone, send_sms


class FakeSNS:
    def __init__(self, error=None):
        self.error = error
        self.calls = []

    def publish(self, **kwargs):
        self.calls.append(kwargs)
        if self.error is not None:
            raise self.error
        return {"MessageId": "sns-sms-1"}


class FakeSES:
    def __init__(self, error=None):
        self.error = error
        self.calls = []

    def send_email(self, **kwargs):
        self.calls.append(kwargs)
        if self.error is not None:
            raise self.error
        return {"MessageId": "ses-1"}


class FakePolly:
    def __init__(self, audio_bytes=b"fake-mp3"):
        self.audio_bytes = audio_bytes
        self.calls = []

    def synthesize_speech(self, **kwargs):
        self.calls.append(kwargs)
        return {"AudioStream": io.BytesIO(self.audio_bytes)}


class FakeS3:
    def __init__(
        self,
        url="https://frost-guard-audio.s3.ap-southeast-2.amazonaws.com/signed.mp3",
        body_bytes=b"fake-mp3",
    ):
        self.url = url
        self.body_bytes = body_bytes
        self.put_calls = []
        self.presign_calls = []
        self.get_calls = []

    def put_object(self, **kwargs):
        self.put_calls.append(kwargs)
        return {}

    def generate_presigned_url(self, client_method, Params=None, ExpiresIn=None):
        self.presign_calls.append((client_method, Params, ExpiresIn))
        return self.url

    def get_object(self, **kwargs):
        self.get_calls.append(kwargs)
        return {"Body": io.BytesIO(self.body_bytes)}


@pytest.mark.parametrize(
    "raw_phone",
    [
        "+919876543210",
        "9876543210",
        "98765 43210",
        "98765-43210",
        "919876543210",
        "(987) 654-3210",
        "+91 (987) 654-3210",
    ],
)
def test_normalize_phone_valid(raw_phone):
    assert normalize_phone(raw_phone) == "+919876543210"


@pytest.mark.parametrize(
    "bad_phone",
    ["", "   ", "12345", "0123456789", "+0123456789", "abc", None, 123, "+911234567890123456"],
)
def test_normalize_phone_invalid_never_leaks_input(bad_phone):
    with pytest.raises(ValueError) as exc_info:
        normalize_phone(bad_phone)
    assert str(exc_info.value) == "Invalid phone"
    if bad_phone not in (None, "", "   "):
        assert str(bad_phone) not in str(exc_info.value)


def test_send_sms_exact_publish_args_and_error(monkeypatch):
    sns = FakeSNS()
    send_sms("98765 43210", "Frost Guard alert text", sns=sns)

    assert sns.calls == [
        {
            "PhoneNumber": "+919876543210",
            "Message": "Frost Guard alert text",
            "MessageAttributes": {
                "AWS.SNS.SMS.SMSType": {
                    "DataType": "String",
                    "StringValue": "Transactional",
                }
            },
        }
    ]

    client_calls = []
    fake_boto3 = types.ModuleType("boto3")

    def fake_client(service, **kwargs):
        client_calls.append((service, kwargs))
        return sns

    fake_boto3.client = fake_client
    monkeypatch.setitem(sys.modules, "boto3", fake_boto3)
    send_sms("+919876543210", "Frost Guard alert text")
    assert client_calls == [("sns", {})]

    bad_sns = FakeSNS(error=RuntimeError("+919876543210 secret-sms-error"))
    with pytest.raises(AlertSendError) as exc_info:
        send_sms("9876543210", "Frost Guard alert text", sns=bad_sns)
    assert str(exc_info.value) == "RuntimeError"
    assert exc_info.value.__cause__ is None
    assert exc_info.value.__suppress_context__ is True
    assert "+919876543210" not in str(exc_info.value)


@pytest.mark.parametrize("lang", ["en", "hi", "mr"])
def test_notify_sms_sends_plain_message_with_no_link(monkeypatch, lang):
    monkeypatch.setenv("ALERT_CHANNEL", "sms")
    monkeypatch.setenv("AUDIO_MODE", "aws")
    monkeypatch.setenv("AUDIO_BUCKET", "frost-guard-audio")

    polly = FakePolly()
    s3 = FakeS3()
    sns = FakeSNS()
    monkeypatch.setattr("alerts.voice._get_polly_client", lambda: polly)
    monkeypatch.setattr("alerts.voice._get_s3_client", lambda: s3)
    monkeypatch.setattr("alerts.sender._get_sns_client", lambda: sns)

    farm = copy.deepcopy(MOCK_FARM)
    farm["language"] = lang
    farm["phone"] = "98765 43210"
    result = copy.deepcopy(MOCK_RESULT)

    out = notify(farm, result)

    assert out["audioUrl"] == s3.url
    assert s3.get_calls == []  # get_audio_bytes only for ses
    assert len(sns.calls) == 1
    assert sns.calls[0]["PhoneNumber"] == "+919876543210"
    assert sns.calls[0]["Message"] == out["message"]
    assert s3.url not in sns.calls[0]["Message"]
    assert "http" not in sns.calls[0]["Message"]


def test_multi_channel_ses_and_sms_partial_and_total_failure(monkeypatch, caplog):
    monkeypatch.setenv("ALERT_CHANNEL", "ses,sms")
    monkeypatch.setenv("SENDER_EMAIL", "alerts@example.com")
    monkeypatch.setenv("AUDIO_MODE", "aws")
    monkeypatch.setenv("AUDIO_BUCKET", "frost-guard-audio")

    polly = FakePolly()
    s3 = FakeS3()
    ses = FakeSES()
    sns = FakeSNS()
    monkeypatch.setattr("alerts.voice._get_polly_client", lambda: polly)
    monkeypatch.setattr("alerts.voice._get_s3_client", lambda: s3)
    monkeypatch.setattr("alerts.sender._get_ses_client", lambda: ses)
    monkeypatch.setattr("alerts.sender._get_sns_client", lambda: sns)

    farm = copy.deepcopy(MOCK_FARM)
    farm["phone"] = "9876543210"

    # Both succeed
    with caplog.at_level(logging.INFO, logger="alerts.notify"):
        out = notify(farm, copy.deepcopy(MOCK_RESULT))
    assert out["audioUrl"] == s3.url
    assert len(ses.calls) == 1
    assert len(sns.calls) == 1
    assert "channels=ses,sms" in caplog.text

    # SES fails, SMS succeeds -> no exception, only sms in succeeded channels
    caplog.clear()
    ses_fail = FakeSES(error=RuntimeError("ses-down"))
    sns_ok = FakeSNS()
    monkeypatch.setattr("alerts.sender._get_ses_client", lambda: ses_fail)
    monkeypatch.setattr("alerts.sender._get_sns_client", lambda: sns_ok)

    with caplog.at_level(logging.INFO, logger="alerts.notify"):
        out2 = notify(farm, copy.deepcopy(MOCK_RESULT))
    assert out2["audioUrl"] == s3.url
    assert len(sns_ok.calls) == 1
    assert "send_failed farmId=demo-1 channel=ses error=AlertSendError" in caplog.text
    assert "channels=sms" in caplog.text

    # Both fail -> re-raises last AlertSendError, no "sent"
    caplog.clear()
    sns_fail = FakeSNS(error=OSError("sns-down"))
    monkeypatch.setattr("alerts.sender._get_sns_client", lambda: sns_fail)

    with caplog.at_level(logging.INFO, logger="alerts.notify"):
        with pytest.raises(AlertSendError) as exc_info:
            notify(farm, copy.deepcopy(MOCK_RESULT))
    assert str(exc_info.value) == "OSError"
    assert "send_failed farmId=demo-1 channel=ses error=AlertSendError" in caplog.text
    assert "send_failed farmId=demo-1 channel=sms error=AlertSendError" in caplog.text
    assert "sent " not in caplog.text


def test_channel_parsing_normalization_and_deduplication(monkeypatch, caplog):
    monkeypatch.setenv("ALERT_CHANNEL", "email, SMS ,sms")
    monkeypatch.setenv("ALERT_TOPIC_ARN", "arn:aws:sns:ap-southeast-2:123:frost-topic")

    sns = FakeSNS()
    monkeypatch.setattr("alerts.sender._get_sns_client", lambda: sns)

    farm = copy.deepcopy(MOCK_FARM)
    farm["phone"] = "9876543210"

    with caplog.at_level(logging.INFO, logger="alerts.notify"):
        notify(farm, copy.deepcopy(MOCK_RESULT))

    assert len(sns.calls) == 2
    assert "TopicArn" in sns.calls[0]
    assert "PhoneNumber" in sns.calls[1]
    assert "channels=email,sms" in caplog.text


@pytest.mark.parametrize("bad_channels", ["mock,sms", "sms,mock", "", "sms,,ses", "fax"])
def test_invalid_channel_lists_raise_and_create_no_aws_client(monkeypatch, bad_channels):
    monkeypatch.setenv("ALERT_CHANNEL", bad_channels)
    monkeypatch.setenv("AUDIO_MODE", "aws")
    monkeypatch.setenv("AUDIO_BUCKET", "frost-guard-audio")

    def fail_if_called():
        raise AssertionError("AWS client should not be created")

    monkeypatch.setattr("alerts.voice._get_polly_client", fail_if_called)
    monkeypatch.setattr("alerts.voice._get_s3_client", fail_if_called)
    monkeypatch.setattr("alerts.sender._get_sns_client", fail_if_called)
    monkeypatch.setattr("alerts.sender._get_ses_client", fail_if_called)

    with pytest.raises(ValueError):
        notify(copy.deepcopy(MOCK_FARM), copy.deepcopy(MOCK_RESULT))


def test_invalid_phone_or_email_with_multi_channel_raises_before_any_aws_call(monkeypatch):
    monkeypatch.setenv("ALERT_CHANNEL", "ses,sms")
    monkeypatch.setenv("SENDER_EMAIL", "alerts@example.com")
    monkeypatch.setenv("AUDIO_MODE", "aws")
    monkeypatch.setenv("AUDIO_BUCKET", "frost-guard-audio")

    def fail_if_called():
        raise AssertionError("Polly/S3/send client should not be called")

    monkeypatch.setattr("alerts.voice._get_polly_client", fail_if_called)
    monkeypatch.setattr("alerts.voice._get_s3_client", fail_if_called)
    monkeypatch.setattr("alerts.sender._get_ses_client", fail_if_called)
    monkeypatch.setattr("alerts.sender._get_sns_client", fail_if_called)

    farm_bad_phone = copy.deepcopy(MOCK_FARM)
    farm_bad_phone["phone"] = "12345"
    with pytest.raises(ValueError):
        notify(farm_bad_phone, copy.deepcopy(MOCK_RESULT))

    farm_bad_email = copy.deepcopy(MOCK_FARM)
    farm_bad_email["email"] = "invalid-email"
    with pytest.raises(ValueError):
        notify(farm_bad_email, copy.deepcopy(MOCK_RESULT))


@pytest.mark.parametrize("channels", ["mock", "email", "ses", "sms", "ses,sms"])
def test_low_risk_sends_nothing_and_creates_no_audio_on_any_channel(
    monkeypatch, caplog, channels
):
    monkeypatch.setenv("ALERT_CHANNEL", channels)
    monkeypatch.setenv("ALERT_TOPIC_ARN", "arn:aws:sns:ap-southeast-2:123:frost-topic")
    monkeypatch.setenv("SENDER_EMAIL", "alerts@example.com")
    monkeypatch.setenv("AUDIO_MODE", "aws")
    monkeypatch.setenv("AUDIO_BUCKET", "frost-guard-audio")

    polly = FakePolly()
    s3 = FakeS3()
    sns = FakeSNS()
    ses = FakeSES()
    monkeypatch.setattr("alerts.voice._get_polly_client", lambda: polly)
    monkeypatch.setattr("alerts.voice._get_s3_client", lambda: s3)
    monkeypatch.setattr("alerts.sender._get_sns_client", lambda: sns)
    monkeypatch.setattr("alerts.sender._get_ses_client", lambda: ses)

    result = copy.deepcopy(MOCK_RESULT)
    result["risk"] = "LOW"
    result["simulated"] = False

    with caplog.at_level(logging.INFO, logger="alerts.notify"):
        out = notify(copy.deepcopy(MOCK_FARM), result)

    assert out["audioUrl"] == ""
    assert polly.calls == []
    assert s3.put_calls == []
    assert s3.get_calls == []
    assert sns.calls == []
    assert ses.calls == []
    assert "skipped" in caplog.text


def test_sms_and_multi_channel_logs_contain_no_pii_or_audio_link(monkeypatch, caplog):
    monkeypatch.setenv("ALERT_CHANNEL", "ses,sms")
    monkeypatch.setenv("SENDER_EMAIL", "Sender@Example.com")
    monkeypatch.setenv("AUDIO_MODE", "aws")
    monkeypatch.setenv("AUDIO_BUCKET", "frost-guard-audio")

    polly = FakePolly()
    s3 = FakeS3()
    ses = FakeSES()
    sns = FakeSNS()
    monkeypatch.setattr("alerts.voice._get_polly_client", lambda: polly)
    monkeypatch.setattr("alerts.voice._get_s3_client", lambda: s3)
    monkeypatch.setattr("alerts.sender._get_ses_client", lambda: ses)
    monkeypatch.setattr("alerts.sender._get_sns_client", lambda: sns)

    farm = copy.deepcopy(MOCK_FARM)
    farm["name"] = "Savitri Deshmukh"
    farm["phone"] = "98765 43210"
    farm["email"] = "Savitri@Example.COM"

    with caplog.at_level(logging.INFO, logger="alerts.notify"):
        out = notify(farm, copy.deepcopy(MOCK_RESULT))

    assert out["audioUrl"] == s3.url
    assert "sent" in caplog.text
    assert "98765 43210" not in caplog.text
    assert "+919876543210" not in caplog.text
    assert "9876543210" not in caplog.text
    assert "Savitri@Example.COM" not in caplog.text
    assert "savitri@example.com" not in caplog.text
    assert "Sender@Example.com" not in caplog.text
    assert "Savitri Deshmukh" not in caplog.text
    assert s3.url not in caplog.text
