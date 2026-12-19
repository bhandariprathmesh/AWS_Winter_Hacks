import copy
import io
import pytest

from alerts.messages import build_speech
from alerts.mock_data import MOCK_FARM, MOCK_RESULT
from alerts.notify import notify
from alerts.voice import audio_key, make_audio, speech_language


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


class FakeSES:
    def __init__(self):
        self.calls = []

    def send_email(self, **kwargs):
        self.calls.append(kwargs)
        return {"MessageId": "ses-1"}


def test_build_speech_english_exact_missing_times_and_simulated():
    result = copy.deepcopy(MOCK_RESULT)
    expected = (
        "Frost Guard alert. HIGH cold risk for your grape. "
        "Minimum temperature 6.2 degrees Celsius. Time 02:00 to 07:00. "
        "Prepare crop protection this evening."
    )
    assert build_speech(result, "en") == expected

    sim_result = copy.deepcopy(MOCK_RESULT)
    sim_result["simulated"] = True
    assert build_speech(sim_result, "en") == "This is a test. " + expected

    no_time = copy.deepcopy(MOCK_RESULT)
    no_time.pop("from", None)
    assert build_speech(no_time, "en") == (
        "Frost Guard alert. HIGH cold risk for your grape. "
        "Minimum temperature 6.2 degrees Celsius. "
        "Prepare crop protection this evening."
    )


def test_build_speech_non_english_uses_hindi():
    result = copy.deepcopy(MOCK_RESULT)
    assert build_speech(result, "hi") == build_speech(result)
    assert build_speech(result, "mr") == build_speech(result)
    assert build_speech(result, "fr") == build_speech(result)


@pytest.mark.parametrize(
    "farm_lang,expected_polly_code,expected_speech_lang",
    [
        ("en", "en-IN", "en"),
        ("hi", "hi-IN", "hi"),
        ("mr", "hi-IN", "hi"),
    ],
)
def test_make_audio_polly_language_code_and_voice(
    monkeypatch, farm_lang, expected_polly_code, expected_speech_lang
):
    monkeypatch.setenv("AUDIO_BUCKET", "frost-guard-audio")
    polly = FakePolly()
    s3 = FakeS3()
    farm = {**MOCK_FARM, "language": farm_lang}
    result = copy.deepcopy(MOCK_RESULT)

    make_audio(result, polly=polly, s3=s3, farm=farm)

    assert polly.calls == [
        {
            "Text": build_speech(result, expected_speech_lang),
            "VoiceId": "Kajal",
            "Engine": "neural",
            "LanguageCode": expected_polly_code,
            "OutputFormat": "mp3",
        }
    ]
    assert s3.put_calls[0]["Key"] == audio_key(result, farm)


def test_audio_key_language_semantics():
    result = copy.deepcopy(MOCK_RESULT)
    en_farm = {**MOCK_FARM, "language": "en"}
    hi_farm = {**MOCK_FARM, "language": "hi"}
    mr_farm = {**MOCK_FARM, "language": "mr"}

    assert speech_language(None) == "hi"
    assert speech_language({}) == "hi"
    assert audio_key(result) == audio_key(result, None)
    assert audio_key(result) == audio_key(result, hi_farm)
    assert audio_key(result, hi_farm) == audio_key(result, mr_farm)
    assert audio_key(result, en_farm) != audio_key(result, hi_farm)


def test_notify_passes_farm_to_make_audio_and_get_audio_bytes(monkeypatch):
    monkeypatch.setenv("ALERT_CHANNEL", "ses")
    monkeypatch.setenv("SENDER_EMAIL", "alerts@example.com")
    monkeypatch.setenv("AUDIO_MODE", "aws")
    monkeypatch.setenv("AUDIO_BUCKET", "frost-guard-audio")

    polly = FakePolly()
    s3 = FakeS3()
    ses = FakeSES()
    monkeypatch.setattr("alerts.voice._get_polly_client", lambda: polly)
    monkeypatch.setattr("alerts.voice._get_s3_client", lambda: s3)
    monkeypatch.setattr("alerts.sender._get_ses_client", lambda: ses)

    en_farm = {**MOCK_FARM, "language": "en"}
    result = copy.deepcopy(MOCK_RESULT)
    expected_key = audio_key(result, en_farm)

    notify(en_farm, result)

    assert polly.calls[0]["LanguageCode"] == "en-IN"
    assert s3.put_calls[0]["Key"] == expected_key
    assert s3.presign_calls[0][1]["Key"] == expected_key
    assert s3.get_calls[0]["Key"] == expected_key
