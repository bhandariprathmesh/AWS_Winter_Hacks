import copy
import logging
import pytest

from alerts.messages import build_message
from alerts.mock_data import MOCK_FARM, MOCK_RESULT
from alerts.notify import notify


EXPECTED_MOCK_MESSAGES = {
    "en": "Frost Guard: HIGH cold risk for your grape. Min 6.2C, 02:00-07:00. Prepare crop protection this evening.",
    "hi": "Frost Guard: अंगूर पर ठंड का अधिक खतरा। न्यूनतम 6.2°C, 02:00-07:00। आज शाम फसल बचाव की तैयारी करें।",
    "mr": "Frost Guard: द्राक्ष पिकाला थंडीचा जास्त धोका. किमान 6.2°C, 02:00-07:00. आज संध्याकाळी पीक संरक्षणाची तयारी करा.",
}


@pytest.mark.parametrize("lang", ["en", "hi", "mr"])
def test_mock_exact_outputs(lang):
    farm = copy.deepcopy(MOCK_FARM)
    farm["language"] = lang
    result = copy.deepcopy(MOCK_RESULT)

    out = notify(farm, result)

    assert out == {"message": EXPECTED_MOCK_MESSAGES[lang], "audioUrl": ""}


@pytest.mark.parametrize("lang", ["en", "hi", "mr"])
@pytest.mark.parametrize("crop", ["grape", "onion", "tomato"])
@pytest.mark.parametrize("risk", ["LOW", "MODERATE", "HIGH", "CRITICAL"])
@pytest.mark.parametrize("simulated", [False, True])
def test_all_combinations_build_cleanly(lang, crop, risk, simulated):
    farm = copy.deepcopy(MOCK_FARM)
    farm["language"] = lang
    result = copy.deepcopy(MOCK_RESULT)
    result["crop"] = crop
    result["risk"] = risk
    result["simulated"] = simulated

    msg = build_message(farm, result)

    assert msg
    assert "{" not in msg
    assert "}" not in msg


@pytest.mark.parametrize("lang", ["en", "hi", "mr"])
@pytest.mark.parametrize("crop", ["grape", "onion", "tomato"])
@pytest.mark.parametrize("risk", ["LOW", "MODERATE", "HIGH", "CRITICAL"])
def test_message_length_limits(lang, crop, risk):
    farm = copy.deepcopy(MOCK_FARM)
    farm["language"] = lang
    result = copy.deepcopy(MOCK_RESULT)
    result["crop"] = crop
    result["risk"] = risk
    result["minTemp"] = -10.0
    result["simulated"] = True

    msg = build_message(farm, result)

    limit = 160 if lang == "en" else 134
    assert len(msg) <= limit


@pytest.mark.parametrize("bad_lang", ["fr", "", None, "__missing__"])
def test_fallback_language_is_english(bad_lang):
    farm = copy.deepcopy(MOCK_FARM)
    if bad_lang == "__missing__":
        farm.pop("language", None)
    else:
        farm["language"] = bad_lang
    result = copy.deepcopy(MOCK_RESULT)

    out = notify(farm, result)

    assert out["message"] == EXPECTED_MOCK_MESSAGES["en"]


@pytest.mark.parametrize(
    "from_val,to_val",
    [
        ("__missing__", "2026-12-18T07:00:00+05:30"),
        ("2026-12-18T02:00:00+05:30", "__missing__"),
        ("__missing__", "__missing__"),
        ("", "2026-12-18T07:00:00+05:30"),
        ("2026-12-18T02:00:00+05:30", ""),
        (None, "2026-12-18T07:00:00+05:30"),
        ("not-a-timestamp", "2026-12-18T07:00:00+05:30"),
        ("2026-12-18T02:00:00+05:30", "invalid"),
    ],
)
def test_missing_or_invalid_times_remove_time_range(from_val, to_val):
    farm = copy.deepcopy(MOCK_FARM)
    result = copy.deepcopy(MOCK_RESULT)
    if from_val == "__missing__":
        result.pop("from", None)
    else:
        result["from"] = from_val
    if to_val == "__missing__":
        result.pop("to", None)
    else:
        result["to"] = to_val

    msg = build_message(farm, result)

    assert (
        msg
        == "Frost Guard: HIGH cold risk for your grape. Min 6.2C. Prepare crop protection this evening."
    )


@pytest.mark.parametrize(
    "from_val,to_val",
    [
        ("2026-12-17T20:30:00+00:00", "2026-12-18T01:30:00+00:00"),
        ("2026-12-18T02:00:00", "2026-12-18T07:00:00"),
    ],
)
def test_utc_and_naive_times_convert_to_ist(from_val, to_val):
    farm = copy.deepcopy(MOCK_FARM)
    result = copy.deepcopy(MOCK_RESULT)
    result["from"] = from_val
    result["to"] = to_val

    msg = build_message(farm, result)

    assert msg == EXPECTED_MOCK_MESSAGES["en"]


@pytest.mark.parametrize(
    "simulated,expect_skipped",
    [
        (False, True),
        (True, False),
    ],
)
def test_low_risk_logging(caplog, simulated, expect_skipped):
    farm = copy.deepcopy(MOCK_FARM)
    result = copy.deepcopy(MOCK_RESULT)
    result["risk"] = "LOW"
    result["simulated"] = simulated

    with caplog.at_level(logging.INFO, logger="alerts.notify"):
        out = notify(farm, result)

    assert out["audioUrl"] == ""
    assert "No action needed tonight." in out["message"]
    if expect_skipped:
        assert "skipped" in caplog.text
        assert out["message"] not in caplog.text
    else:
        assert "skipped" not in caplog.text
        assert out["message"] in caplog.text


@pytest.mark.parametrize("risk", ["LOW", "HIGH"])
@pytest.mark.parametrize("simulated", [False, True])
def test_pii_never_logged(caplog, risk, simulated):
    farm = copy.deepcopy(MOCK_FARM)
    farm["name"] = "Savitri Deshmukh"
    farm["phone"] = "+919876543210"
    farm["lat"] = 19.1234
    farm["lon"] = 74.5678
    result = copy.deepcopy(MOCK_RESULT)
    result["risk"] = risk
    result["simulated"] = simulated

    with caplog.at_level(logging.INFO, logger="alerts.notify"):
        notify(farm, result)

    assert farm["phone"] not in caplog.text
    assert farm["name"] not in caplog.text
    assert "19.1234" not in caplog.text
    assert "74.5678" not in caplog.text


@pytest.mark.parametrize(
    "field,bad_value",
    [
        ("crop", "banana"),
        ("crop", None),
        ("crop", "__missing__"),
        ("risk", "EXTREME"),
        ("risk", None),
        ("risk", "__missing__"),
        ("minTemp", None),
        ("minTemp", "6.2"),
        ("minTemp", True),
        ("minTemp", float("nan")),
        ("minTemp", "__missing__"),
    ],
)
def test_bad_result_fields_raise_value_error(field, bad_value):
    farm = copy.deepcopy(MOCK_FARM)
    result = copy.deepcopy(MOCK_RESULT)
    if bad_value == "__missing__":
        result.pop(field, None)
    else:
        result[field] = bad_value

    with pytest.raises(ValueError) as exc_info:
        notify(farm, result)

    if field in ("crop", "risk") and bad_value != "__missing__":
        assert str(bad_value) in str(exc_info.value)


@pytest.mark.parametrize("bad_channel", ["sms", "sns", ""])
def test_bad_alert_channel_raises_value_error(monkeypatch, bad_channel):
    monkeypatch.setenv("ALERT_CHANNEL", bad_channel)
    farm = copy.deepcopy(MOCK_FARM)
    result = copy.deepcopy(MOCK_RESULT)

    with pytest.raises(ValueError):
        notify(farm, result)


@pytest.mark.parametrize("risk", ["LOW", "HIGH"])
@pytest.mark.parametrize("simulated", [False, True])
def test_inputs_unchanged_after_notify(risk, simulated):
    farm = copy.deepcopy(MOCK_FARM)
    result = copy.deepcopy(MOCK_RESULT)
    result["risk"] = risk
    result["simulated"] = simulated

    farm_snapshot = copy.deepcopy(farm)
    result_snapshot = copy.deepcopy(result)

    notify(farm, result)

    assert farm == farm_snapshot
    assert result == result_snapshot
