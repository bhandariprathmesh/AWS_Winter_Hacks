import copy
from email import policy
from email.parser import BytesParser
import io
import logging
import sys
import types
import pytest

from alerts.mock_data import MOCK_FARM, MOCK_RESULT
from alerts.notify import notify
from alerts.sender import AlertSendError, send_ses
from alerts.voice import get_audio_bytes


class FakeSES:
    def __init__(self, error=None):
        self.error = error
        self.calls = []

    def send_email(self, **kwargs):
        self.calls.append(kwargs)
        if self.error is not None:
            raise self.error
        return {"MessageId": "ses-msg-1"}


class FakeSNS:
    def __init__(self):
        self.calls = []

    def publish(self, **kwargs):
        self.calls.append(kwargs)
        return {"MessageId": "sns-msg-1"}


class FakePolly:
    def __init__(self, audio_bytes=b"fake-mp3-bytes", error=None):
        self.audio_bytes = audio_bytes
        self.error = error
        self.calls = []

    def synthesize_speech(self, **kwargs):
        self.calls.append(kwargs)
        if self.error is not None:
            raise self.error
        return {"AudioStream": io.BytesIO(self.audio_bytes)}


class FakeS3:
    def __init__(
        self,
        url="https://frost-guard-audio.s3.ap-southeast-2.amazonaws.com/signed.mp3",
        body_bytes=b"fake-mp3-bytes",
        get_error=None,
    ):
        self.url = url
        self.body_bytes = body_bytes
        self.get_error = get_error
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
        if self.get_error is not None:
            raise self.get_error
        return {"Body": io.BytesIO(self.body_bytes)}


def test_send_ses_exact_arguments_and_raw_mime_with_hindi_and_attachment(monkeypatch):
    monkeypatch.setenv("SENDER_EMAIL", "alerts@example.com")
    ses = FakeSES()
    hindi_msg = "Frost Guard: अंगूर पर ठंड का अधिक खतरा। न्यूनतम 6.2°C, 02:00-07:00। आज शाम फसल बचाव की तैयारी करें।"
    mp3_bytes = b"\xff\xfb\x90\x00fake-mp3-payload"

    send_ses("  Farmer@Example.COM ", hindi_msg, mp3_bytes, False, ses=ses)

    assert len(ses.calls) == 1
    call = ses.calls[0]
    assert call["FromEmailAddress"] == "alerts@example.com"
    assert call["Destination"] == {"ToAddresses": ["farmer@example.com"]}
    raw_data = call["Content"]["Raw"]["Data"]
    assert isinstance(raw_data, bytes)

    parsed = BytesParser(policy=policy.default).parsebytes(raw_data)
    assert parsed["From"] == "alerts@example.com"
    assert parsed["To"] == "farmer@example.com"
    assert parsed["Subject"] == "Frost Guard alert"

    body_part = parsed.get_body(preferencelist=("plain",))
    assert body_part is not None
    body_text = body_part.get_content()
    assert hindi_msg in body_text
    assert "\n\nHindi voice alert attached (frost-alert.mp3)." in body_text

    attachments = list(parsed.iter_attachments())
    assert len(attachments) == 1
    att = attachments[0]
    assert att.get_content_type() == "audio/mpeg"
    assert att.get_filename() == "frost-alert.mp3"
    assert att.get_payload(decode=True) == mp3_bytes


def test_send_ses_without_audio_has_no_attachment_and_no_attached_line(monkeypatch):
    monkeypatch.setenv("SENDER_EMAIL", "alerts@example.com")
    ses = FakeSES()

    send_ses("farmer@example.com", "Frost Guard alert text", b"", False, ses=ses)

    raw_data = ses.calls[0]["Content"]["Raw"]["Data"]
    parsed = BytesParser(policy=policy.default).parsebytes(raw_data)
    assert list(parsed.iter_attachments()) == []
    body_text = parsed.get_body(preferencelist=("plain",)).get_content()
    assert body_text.strip() == "Frost Guard alert text"
    assert "attached" not in body_text.lower()


def test_send_ses_simulated_subject(monkeypatch):
    monkeypatch.setenv("SENDER_EMAIL", "alerts@example.com")
    ses = FakeSES()

    send_ses("farmer@example.com", "TEST: Frost message", b"", True, ses=ses)

    parsed = BytesParser(policy=policy.default).parsebytes(
        ses.calls[0]["Content"]["Raw"]["Data"]
    )
    assert parsed["Subject"] == "TEST: Frost Guard alert"


def test_send_ses_lazy_boto3_client_no_region(monkeypatch):
    monkeypatch.setenv("SENDER_EMAIL", "alerts@example.com")
    ses = FakeSES()
    client_calls = []
    fake_boto3 = types.ModuleType("boto3")

    def fake_client(service, **kwargs):
        client_calls.append((service, kwargs))
        return ses

    fake_boto3.client = fake_client
    monkeypatch.setitem(sys.modules, "boto3", fake_boto3)

    send_ses("farmer@example.com", "Frost message", b"", False)

    assert client_calls == [("sesv2", {})]
    assert len(ses.calls) == 1


@pytest.mark.parametrize("bad_sender", ["__missing__", "", "   ", "no-at-sign"])
def test_invalid_sender_email_raises_and_creates_no_aws_client(monkeypatch, bad_sender):
    if bad_sender == "__missing__":
        monkeypatch.delenv("SENDER_EMAIL", raising=False)
    else:
        monkeypatch.setenv("SENDER_EMAIL", bad_sender)

    monkeypatch.setenv("ALERT_CHANNEL", "ses")
    monkeypatch.setenv("AUDIO_MODE", "aws")
    monkeypatch.setenv("AUDIO_BUCKET", "frost-guard-audio")

    def fail_if_called():
        raise AssertionError("AWS client helper should not be called")

    monkeypatch.setattr("alerts.voice._get_polly_client", fail_if_called)
    monkeypatch.setattr("alerts.voice._get_s3_client", fail_if_called)
    monkeypatch.setattr("alerts.sender._get_ses_client", fail_if_called)

    with pytest.raises(ValueError):
        send_ses("farmer@example.com", "Frost message", b"", False)

    with pytest.raises(ValueError):
        notify(copy.deepcopy(MOCK_FARM), copy.deepcopy(MOCK_RESULT))


@pytest.mark.parametrize("bad_email", ["__missing__", None, "", "   ", "no-at-sign", 123])
def test_invalid_recipient_email_raises_and_creates_no_aws_client(monkeypatch, bad_email):
    monkeypatch.setenv("SENDER_EMAIL", "alerts@example.com")
    monkeypatch.setenv("ALERT_CHANNEL", "ses")
    monkeypatch.setenv("AUDIO_MODE", "aws")
    monkeypatch.setenv("AUDIO_BUCKET", "frost-guard-audio")

    def fail_if_called():
        raise AssertionError("AWS client helper should not be called")

    monkeypatch.setattr("alerts.voice._get_polly_client", fail_if_called)
    monkeypatch.setattr("alerts.voice._get_s3_client", fail_if_called)
    monkeypatch.setattr("alerts.sender._get_ses_client", fail_if_called)

    if bad_email != "__missing__":
        with pytest.raises(ValueError):
            send_ses(bad_email, "Frost message", b"", False)

    farm = copy.deepcopy(MOCK_FARM)
    if bad_email == "__missing__":
        farm.pop("email", None)
    else:
        farm["email"] = bad_email

    with pytest.raises(ValueError):
        notify(farm, copy.deepcopy(MOCK_RESULT))


def test_ses_send_failure_raises_alert_send_error_and_logs_no_sent(monkeypatch, caplog):
    monkeypatch.setenv("SENDER_EMAIL", "alerts@example.com")
    monkeypatch.setenv("ALERT_CHANNEL", "ses")
    ses = FakeSES(error=RuntimeError("farmer@example.com secret-ses-detail"))
    monkeypatch.setattr("alerts.sender._get_ses_client", lambda: ses)

    with pytest.raises(AlertSendError) as direct_exc:
        send_ses("farmer@example.com", "Frost message", b"", False, ses=ses)
    assert str(direct_exc.value) == "RuntimeError"
    assert direct_exc.value.__cause__ is None
    assert direct_exc.value.__suppress_context__ is True
    assert "farmer@example.com" not in str(direct_exc.value)

    farm = copy.deepcopy(MOCK_FARM)
    farm["email"] = "Savitri@Example.com"
    farm["phone"] = "+919876543210"
    result = copy.deepcopy(MOCK_RESULT)

    with caplog.at_level(logging.INFO, logger="alerts.notify"):
        with pytest.raises(AlertSendError) as notify_exc:
            notify(farm, result)

    assert str(notify_exc.value) == "RuntimeError"
    assert "sent" not in caplog.text
    assert "demo-1" in caplog.text
    assert "AlertSendError" in caplog.text
    assert "secret-ses-detail" not in caplog.text
    assert "Savitri@Example.com" not in caplog.text
    assert "savitri@example.com" not in caplog.text
    assert "alerts@example.com" not in caplog.text
    assert farm["phone"] not in caplog.text


def test_ses_make_audio_failure_still_sends_without_attachment(monkeypatch, caplog):
    monkeypatch.setenv("SENDER_EMAIL", "alerts@example.com")
    monkeypatch.setenv("ALERT_CHANNEL", "ses")
    monkeypatch.setenv("AUDIO_MODE", "aws")
    monkeypatch.setenv("AUDIO_BUCKET", "frost-guard-audio")

    polly = FakePolly(error=RuntimeError("polly-down"))
    s3 = FakeS3()
    ses = FakeSES()
    monkeypatch.setattr("alerts.voice._get_polly_client", lambda: polly)
    monkeypatch.setattr("alerts.voice._get_s3_client", lambda: s3)
    monkeypatch.setattr("alerts.sender._get_ses_client", lambda: ses)

    with caplog.at_level(logging.INFO, logger="alerts.notify"):
        out = notify(copy.deepcopy(MOCK_FARM), copy.deepcopy(MOCK_RESULT))

    assert out["audioUrl"] == ""
    assert len(ses.calls) == 1
    assert s3.get_calls == []
    parsed = BytesParser(policy=policy.default).parsebytes(
        ses.calls[0]["Content"]["Raw"]["Data"]
    )
    assert list(parsed.iter_attachments()) == []
    assert "demo-1" in caplog.text
    assert "RuntimeError" in caplog.text
    assert "sent" in caplog.text


def test_ses_get_audio_bytes_failure_still_sends_without_attachment(monkeypatch, caplog):
    monkeypatch.setenv("SENDER_EMAIL", "alerts@example.com")
    monkeypatch.setenv("ALERT_CHANNEL", "ses")
    monkeypatch.setenv("AUDIO_MODE", "aws")
    monkeypatch.setenv("AUDIO_BUCKET", "frost-guard-audio")

    polly = FakePolly()
    s3 = FakeS3(get_error=OSError("s3-read-error"))
    ses = FakeSES()
    monkeypatch.setattr("alerts.voice._get_polly_client", lambda: polly)
    monkeypatch.setattr("alerts.voice._get_s3_client", lambda: s3)
    monkeypatch.setattr("alerts.sender._get_ses_client", lambda: ses)

    with caplog.at_level(logging.INFO, logger="alerts.notify"):
        out = notify(copy.deepcopy(MOCK_FARM), copy.deepcopy(MOCK_RESULT))

    assert out["audioUrl"] == s3.url
    assert len(ses.calls) == 1
    parsed = BytesParser(policy=policy.default).parsebytes(
        ses.calls[0]["Content"]["Raw"]["Data"]
    )
    assert list(parsed.iter_attachments()) == []
    assert "demo-1" in caplog.text
    assert "OSError" in caplog.text
    assert "s3-read-error" not in caplog.text
    assert "sent" in caplog.text


def test_ses_low_risk_never_sends_and_never_creates_audio(monkeypatch, caplog):
    monkeypatch.setenv("SENDER_EMAIL", "alerts@example.com")
    monkeypatch.setenv("ALERT_CHANNEL", "ses")
    monkeypatch.setenv("AUDIO_MODE", "aws")
    monkeypatch.setenv("AUDIO_BUCKET", "frost-guard-audio")

    polly = FakePolly()
    s3 = FakeS3()
    ses = FakeSES()
    monkeypatch.setattr("alerts.voice._get_polly_client", lambda: polly)
    monkeypatch.setattr("alerts.voice._get_s3_client", lambda: s3)
    monkeypatch.setattr("alerts.sender._get_ses_client", lambda: ses)

    farm = copy.deepcopy(MOCK_FARM)
    farm.pop("email", None)
    result = copy.deepcopy(MOCK_RESULT)
    result["risk"] = "LOW"
    result["simulated"] = False

    with caplog.at_level(logging.INFO, logger="alerts.notify"):
        out = notify(farm, result)

    assert out["audioUrl"] == ""
    assert polly.calls == []
    assert s3.put_calls == []
    assert s3.get_calls == []
    assert ses.calls == []
    assert "skipped" in caplog.text
    assert "sent" not in caplog.text


def test_ses_success_with_audio_and_no_pii_in_logs(monkeypatch, caplog):
    monkeypatch.setenv("SENDER_EMAIL", "Sender@Example.com")
    monkeypatch.setenv("ALERT_CHANNEL", "ses")
    monkeypatch.setenv("AUDIO_MODE", "aws")
    monkeypatch.setenv("AUDIO_BUCKET", "frost-guard-audio")

    mp3_bytes = b"hindi-mp3-audio-bytes"
    audio_url = "https://frost-guard-audio.s3.ap-southeast-2.amazonaws.com/signed.mp3"
    polly = FakePolly(audio_bytes=mp3_bytes)
    s3 = FakeS3(url=audio_url, body_bytes=mp3_bytes)
    ses = FakeSES()
    monkeypatch.setattr("alerts.voice._get_polly_client", lambda: polly)
    monkeypatch.setattr("alerts.voice._get_s3_client", lambda: s3)
    monkeypatch.setattr("alerts.sender._get_ses_client", lambda: ses)

    farm = copy.deepcopy(MOCK_FARM)
    farm["language"] = "hi"
    farm["name"] = "Savitri Deshmukh"
    farm["phone"] = "+919876543210"
    farm["email"] = "  Savitri@Example.COM "
    result = copy.deepcopy(MOCK_RESULT)

    with caplog.at_level(logging.INFO, logger="alerts.notify"):
        out = notify(farm, result)

    assert out["audioUrl"] == audio_url
    assert len(polly.calls) == 1
    assert len(s3.put_calls) == 1
    assert len(s3.get_calls) == 1
    assert len(ses.calls) == 1

    parsed = BytesParser(policy=policy.default).parsebytes(
        ses.calls[0]["Content"]["Raw"]["Data"]
    )
    assert parsed["From"] == "Sender@Example.com"
    assert parsed["To"] == "savitri@example.com"
    attachments = list(parsed.iter_attachments())
    assert len(attachments) == 1
    assert attachments[0].get_filename() == "frost-alert.mp3"
    assert attachments[0].get_payload(decode=True) == mp3_bytes

    assert "sent" in caplog.text
    assert "Sender@Example.com" not in caplog.text
    assert "Savitri@Example.COM" not in caplog.text
    assert "savitri@example.com" not in caplog.text
    assert farm["phone"] not in caplog.text
    assert farm["name"] not in caplog.text
    assert audio_url not in caplog.text


def test_mock_and_email_channels_still_work_alongside_ses(monkeypatch):
    monkeypatch.delenv("ALERT_CHANNEL", raising=False)
    monkeypatch.delenv("AUDIO_MODE", raising=False)
    ses = FakeSES()
    sns = FakeSNS()
    monkeypatch.setattr("alerts.sender._get_ses_client", lambda: ses)
    monkeypatch.setattr("alerts.sender._get_sns_client", lambda: sns)

    mock_out = notify(copy.deepcopy(MOCK_FARM), copy.deepcopy(MOCK_RESULT))
    assert mock_out["audioUrl"] == ""
    assert ses.calls == []
    assert sns.calls == []

    monkeypatch.setenv("ALERT_CHANNEL", "email")
    monkeypatch.setenv("ALERT_TOPIC_ARN", "arn:aws:sns:ap-southeast-2:123:frost-topic")
    email_out = notify(copy.deepcopy(MOCK_FARM), copy.deepcopy(MOCK_RESULT))
    assert email_out["audioUrl"] == ""
    assert len(sns.calls) == 1
    assert ses.calls == []


def test_get_audio_bytes_uses_bucket_and_key(monkeypatch):
    monkeypatch.setenv("AUDIO_BUCKET", "frost-guard-audio")
    s3 = FakeS3(body_bytes=b"abc123")
    data = get_audio_bytes(copy.deepcopy(MOCK_RESULT), s3=s3)
    assert data == b"abc123"
    assert len(s3.get_calls) == 1
    assert s3.get_calls[0]["Bucket"] == "frost-guard-audio"
    assert s3.get_calls[0]["Key"].startswith("audio/demo-1/")


@pytest.mark.parametrize("bad_channel", ["fax", "push", "whatsapp", ""])
def test_unknown_alert_channel_raises_value_error(monkeypatch, bad_channel):
    monkeypatch.setenv("ALERT_CHANNEL", bad_channel)
    with pytest.raises(ValueError):
        notify(copy.deepcopy(MOCK_FARM), copy.deepcopy(MOCK_RESULT))
