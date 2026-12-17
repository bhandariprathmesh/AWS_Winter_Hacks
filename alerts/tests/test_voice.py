import copy
import hashlib
import io
import logging
import sys
import types
import pytest

from alerts.messages import build_speech
from alerts.mock_data import MOCK_FARM, MOCK_RESULT
from alerts.notify import notify
from alerts.voice import audio_key, get_audio_url, make_audio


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
        url="https://bucket.s3.ap-south-1.amazonaws.com/presigned",
        put_error=None,
        url_error=None,
    ):
        self.url = url
        self.put_error = put_error
        self.url_error = url_error
        self.put_calls = []
        self.presign_calls = []

    def put_object(self, **kwargs):
        self.put_calls.append(kwargs)
        if self.put_error is not None:
            raise self.put_error
        return {}

    def generate_presigned_url(self, client_method, Params=None, ExpiresIn=None):
        self.presign_calls.append(
            {
                "client_method": client_method,
                "Params": Params,
                "ExpiresIn": ExpiresIn,
            }
        )
        if self.url_error is not None:
            raise self.url_error
        return self.url


def test_build_speech_default_and_simulated():
    result = copy.deepcopy(MOCK_RESULT)
    expected = (
        "फ्रॉस्ट गार्ड चेतावनी। अंगूर पर ठंड का अधिक खतरा। "
        "न्यूनतम तापमान 6.2 डिग्री सेल्सियस। समय 02:00 से 07:00 तक। "
        "आज शाम फसल बचाव की तैयारी करें।"
    )
    assert build_speech(result) == expected

    sim_result = copy.deepcopy(MOCK_RESULT)
    sim_result["simulated"] = True
    assert build_speech(sim_result) == "यह एक टेस्ट है। " + expected


@pytest.mark.parametrize(
    "from_val,to_val",
    [
        ("__missing__", "2026-12-18T07:00:00+05:30"),
        ("2026-12-18T02:00:00+05:30", ""),
        (None, "2026-12-18T07:00:00+05:30"),
        ("bad", "2026-12-18T07:00:00+05:30"),
    ],
)
def test_build_speech_missing_times_removes_time_sentence(from_val, to_val):
    result = copy.deepcopy(MOCK_RESULT)
    if from_val == "__missing__":
        result.pop("from", None)
    else:
        result["from"] = from_val
    result["to"] = to_val

    speech = build_speech(result)

    assert "समय" not in speech
    assert (
        speech
        == "फ्रॉस्ट गार्ड चेतावनी। अंगूर पर ठंड का अधिक खतरा। न्यूनतम तापमान 6.2 डिग्री सेल्सियस। आज शाम फसल बचाव की तैयारी करें।"
    )


def test_audio_key_deterministic_and_temp_sensitive():
    r1 = copy.deepcopy(MOCK_RESULT)
    r2 = copy.deepcopy(MOCK_RESULT)
    r3 = copy.deepcopy(MOCK_RESULT)
    r3["minTemp"] = 5.0

    k1 = audio_key(r1)
    k2 = audio_key(r2)
    k3 = audio_key(r3)

    expected_digest = hashlib.sha256(build_speech(r1).encode("utf-8")).hexdigest()[:16]
    assert k1 == f"audio/demo-1/{expected_digest}.mp3"
    assert k1 == k2
    assert k3 != k1


def test_make_audio_exact_polly_and_s3_arguments(monkeypatch):
    monkeypatch.setenv("AUDIO_BUCKET", "frost-guard-audio")
    result = copy.deepcopy(MOCK_RESULT)
    polly = FakePolly(audio_bytes=b"mp3-data")
    s3 = FakeS3(url="https://frost-guard-audio.s3.ap-south-1.amazonaws.com/key?sig=1")

    url = make_audio(result, polly=polly, s3=s3)

    expected_speech = build_speech(result)
    expected_key = audio_key(result)
    assert url == "https://frost-guard-audio.s3.ap-south-1.amazonaws.com/key?sig=1"
    assert polly.calls == [
        {
            "Text": expected_speech,
            "VoiceId": "Kajal",
            "Engine": "neural",
            "LanguageCode": "hi-IN",
            "OutputFormat": "mp3",
        }
    ]
    assert s3.put_calls == [
        {
            "Bucket": "frost-guard-audio",
            "Key": expected_key,
            "Body": b"mp3-data",
            "ContentType": "audio/mpeg",
        }
    ]
    assert s3.presign_calls == [
        {
            "client_method": "get_object",
            "Params": {"Bucket": "frost-guard-audio", "Key": expected_key},
            "ExpiresIn": 3600,
        }
    ]


def test_lazy_boto3_client_configuration(monkeypatch):
    monkeypatch.setenv("AUDIO_BUCKET", "frost-guard-audio")
    polly = FakePolly()
    s3 = FakeS3()
    client_calls = []
    config_calls = []

    class FakeConfig:
        def __init__(self, **kwargs):
            config_calls.append(kwargs)
            self.kwargs = kwargs

    fake_boto3 = types.ModuleType("boto3")

    def fake_client(service, **kwargs):
        client_calls.append((service, kwargs))
        return polly if service == "polly" else s3

    fake_boto3.client = fake_client

    fake_botocore = types.ModuleType("botocore")
    fake_botocore_config = types.ModuleType("botocore.config")
    fake_botocore_config.Config = FakeConfig

    monkeypatch.setitem(sys.modules, "boto3", fake_boto3)
    monkeypatch.setitem(sys.modules, "botocore", fake_botocore)
    monkeypatch.setitem(sys.modules, "botocore.config", fake_botocore_config)

    url = make_audio(copy.deepcopy(MOCK_RESULT))

    assert url == s3.url
    assert client_calls[0] == ("polly", {"region_name": "ap-south-1"})
    assert client_calls[1][0] == "s3"
    assert client_calls[1][1]["region_name"] == "ap-south-1"
    assert config_calls == [
        {"signature_version": "s3v4", "s3": {"addressing_style": "virtual"}}
    ]


@pytest.mark.parametrize("bucket_val", [None, ""])
def test_missing_audio_bucket_raises_value_error(monkeypatch, bucket_val):
    if bucket_val is None:
        monkeypatch.delenv("AUDIO_BUCKET", raising=False)
    else:
        monkeypatch.setenv("AUDIO_BUCKET", bucket_val)

    polly = FakePolly()
    s3 = FakeS3()

    with pytest.raises(ValueError):
        get_audio_url("audio/demo-1/abc.mp3", s3=s3)

    with pytest.raises(ValueError):
        make_audio(copy.deepcopy(MOCK_RESULT), polly=polly, s3=s3)

    monkeypatch.setenv("AUDIO_MODE", "aws")
    with pytest.raises(ValueError):
        notify(copy.deepcopy(MOCK_FARM), copy.deepcopy(MOCK_RESULT))

    assert polly.calls == []
    assert s3.put_calls == []


@pytest.mark.parametrize("bad_mode", ["invalid", "", "polly"])
def test_bad_audio_mode_raises_value_error(monkeypatch, bad_mode):
    monkeypatch.setenv("AUDIO_MODE", bad_mode)

    with pytest.raises(ValueError):
        notify(copy.deepcopy(MOCK_FARM), copy.deepcopy(MOCK_RESULT))


def test_polly_failure_returns_message_and_empty_audio_url(monkeypatch, caplog):
    monkeypatch.setenv("AUDIO_MODE", "aws")
    monkeypatch.setenv("AUDIO_BUCKET", "frost-guard-audio")
    polly = FakePolly(error=RuntimeError("sensitive-polly-detail"))
    s3 = FakeS3()
    monkeypatch.setattr("alerts.voice._get_polly_client", lambda: polly)
    monkeypatch.setattr("alerts.voice._get_s3_client", lambda: s3)

    farm = copy.deepcopy(MOCK_FARM)
    farm["name"] = "Savitri Deshmukh"
    farm["phone"] = "+919876543210"
    result = copy.deepcopy(MOCK_RESULT)

    with caplog.at_level(logging.INFO, logger="alerts.notify"):
        out = notify(farm, result)

    assert out["audioUrl"] == ""
    assert "Frost Guard: HIGH cold risk for your grape." in out["message"]
    assert "demo-1" in caplog.text
    assert "RuntimeError" in caplog.text
    assert "sensitive-polly-detail" not in caplog.text
    assert farm["phone"] not in caplog.text
    assert farm["name"] not in caplog.text
    assert s3.put_calls == []


def test_s3_failure_returns_message_and_empty_audio_url(monkeypatch, caplog):
    monkeypatch.setenv("AUDIO_MODE", "aws")
    monkeypatch.setenv("AUDIO_BUCKET", "frost-guard-audio")
    polly = FakePolly()
    s3 = FakeS3(put_error=OSError("sensitive-s3-detail"))
    monkeypatch.setattr("alerts.voice._get_polly_client", lambda: polly)
    monkeypatch.setattr("alerts.voice._get_s3_client", lambda: s3)

    farm = copy.deepcopy(MOCK_FARM)
    farm["name"] = "Savitri Deshmukh"
    farm["phone"] = "+919876543210"
    result = copy.deepcopy(MOCK_RESULT)

    with caplog.at_level(logging.INFO, logger="alerts.notify"):
        out = notify(farm, result)

    assert out["audioUrl"] == ""
    assert "Frost Guard: HIGH cold risk for your grape." in out["message"]
    assert "demo-1" in caplog.text
    assert "OSError" in caplog.text
    assert "sensitive-s3-detail" not in caplog.text
    assert farm["phone"] not in caplog.text
    assert farm["name"] not in caplog.text


def test_low_risk_calls_neither_client_and_logs_no_pii(monkeypatch, caplog):
    monkeypatch.setenv("AUDIO_MODE", "aws")
    monkeypatch.setenv("AUDIO_BUCKET", "frost-guard-audio")
    polly = FakePolly()
    s3 = FakeS3()
    monkeypatch.setattr("alerts.voice._get_polly_client", lambda: polly)
    monkeypatch.setattr("alerts.voice._get_s3_client", lambda: s3)

    farm = copy.deepcopy(MOCK_FARM)
    farm["name"] = "Savitri Deshmukh"
    farm["phone"] = "+919876543210"
    result = copy.deepcopy(MOCK_RESULT)
    result["risk"] = "LOW"
    result["simulated"] = False

    with caplog.at_level(logging.INFO, logger="alerts.notify"):
        out = notify(farm, result)

    assert out["audioUrl"] == ""
    assert "No action needed tonight." in out["message"]
    assert polly.calls == []
    assert s3.put_calls == []
    assert s3.presign_calls == []
    assert "skipped" in caplog.text
    assert farm["phone"] not in caplog.text
    assert farm["name"] not in caplog.text


@pytest.mark.parametrize("audio_mode", ["mock", None])
def test_mock_mode_calls_neither_client(monkeypatch, audio_mode):
    if audio_mode is None:
        monkeypatch.delenv("AUDIO_MODE", raising=False)
    else:
        monkeypatch.setenv("AUDIO_MODE", audio_mode)

    polly = FakePolly()
    s3 = FakeS3()
    monkeypatch.setattr("alerts.voice._get_polly_client", lambda: polly)
    monkeypatch.setattr("alerts.voice._get_s3_client", lambda: s3)

    out = notify(copy.deepcopy(MOCK_FARM), copy.deepcopy(MOCK_RESULT))

    assert out["audioUrl"] == ""
    assert polly.calls == []
    assert s3.put_calls == []
    assert s3.presign_calls == []


def test_aws_mode_success_returns_audio_url_and_logs_no_pii(monkeypatch, caplog):
    monkeypatch.setenv("AUDIO_MODE", "aws")
    monkeypatch.setenv("AUDIO_BUCKET", "frost-guard-audio")
    polly = FakePolly()
    s3 = FakeS3(url="https://frost-guard-audio.s3.ap-south-1.amazonaws.com/audio.mp3")
    monkeypatch.setattr("alerts.voice._get_polly_client", lambda: polly)
    monkeypatch.setattr("alerts.voice._get_s3_client", lambda: s3)

    farm = copy.deepcopy(MOCK_FARM)
    farm["name"] = "Savitri Deshmukh"
    farm["phone"] = "+919876543210"
    result = copy.deepcopy(MOCK_RESULT)

    with caplog.at_level(logging.INFO, logger="alerts.notify"):
        out = notify(farm, result)

    assert out == {
        "message": "Frost Guard: HIGH cold risk for your grape. Min 6.2C, 02:00-07:00. Prepare crop protection this evening.",
        "audioUrl": "https://frost-guard-audio.s3.ap-south-1.amazonaws.com/audio.mp3",
    }
    assert len(polly.calls) == 1
    assert len(s3.put_calls) == 1
    assert len(s3.presign_calls) == 1
    assert farm["phone"] not in caplog.text
    assert farm["name"] not in caplog.text


@pytest.mark.parametrize("bad_farm_id", ["__missing__", None, "", "   ", 123])
def test_audio_key_invalid_farm_id_raises_value_error(bad_farm_id):
    result = copy.deepcopy(MOCK_RESULT)
    if bad_farm_id == "__missing__":
        result.pop("farmId", None)
    else:
        result["farmId"] = bad_farm_id

    with pytest.raises(ValueError):
        audio_key(result)
