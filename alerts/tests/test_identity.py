import sys
import types
import pytest

from alerts.sender import AlertSendError, ensure_ses_identity


class FakeSES:
    def __init__(self, error=None):
        self.error = error
        self.calls = []

    def create_email_identity(self, **kwargs):
        self.calls.append(kwargs)
        if self.error is not None:
            raise self.error
        return {"IdentityType": "EMAIL_ADDRESS"}


class FakeClientError(Exception):
    def __init__(self, code, message=""):
        super().__init__(message)
        self.response = {"Error": {"Code": code, "Message": message}}


def test_ensure_ses_identity_created_and_lazy_client(monkeypatch):
    ses = FakeSES()
    status = ensure_ses_identity("farmer@example.com", ses=ses)

    assert status == "created"
    assert ses.calls == [{"EmailIdentity": "farmer@example.com"}]

    client_calls = []
    fake_boto3 = types.ModuleType("boto3")

    def fake_client(service, **kwargs):
        client_calls.append((service, kwargs))
        return ses

    fake_boto3.client = fake_client
    monkeypatch.setitem(sys.modules, "boto3", fake_boto3)

    status2 = ensure_ses_identity("farmer@example.com")
    assert status2 == "created"
    assert client_calls == [("sesv2", {})]


def test_ensure_ses_identity_already_exists_returns_exists():
    ses = FakeSES(
        error=FakeClientError(
            "AlreadyExistsException", "farmer@example.com already exists"
        )
    )

    status = ensure_ses_identity("farmer@example.com", ses=ses)

    assert status == "exists"
    assert ses.calls == [{"EmailIdentity": "farmer@example.com"}]


@pytest.mark.parametrize(
    "error,expected_name",
    [
        (
            FakeClientError("AccessDeniedException", "farmer@example.com denied"),
            "FakeClientError",
        ),
        (RuntimeError("farmer@example.com network failure"), "RuntimeError"),
    ],
)
def test_ensure_ses_identity_other_error_raises_alert_send_error(error, expected_name):
    ses = FakeSES(error=error)

    with pytest.raises(AlertSendError) as exc_info:
        ensure_ses_identity("farmer@example.com", ses=ses)

    assert str(exc_info.value) == expected_name
    assert exc_info.value.__cause__ is None
    assert exc_info.value.__suppress_context__ is True
    assert "farmer@example.com" not in str(exc_info.value)


@pytest.mark.parametrize("bad_email", [None, "", "   ", "no-at-sign", 123])
def test_ensure_ses_identity_invalid_email_raises_and_creates_no_client(
    monkeypatch, bad_email
):
    def fail_if_called():
        raise AssertionError("SES client should not be created")

    monkeypatch.setattr("alerts.sender._get_ses_client", fail_if_called)

    with pytest.raises(ValueError) as exc_info:
        ensure_ses_identity(bad_email)

    if bad_email not in (None, "", "   "):
        assert str(bad_email) not in str(exc_info.value)


def test_ensure_ses_identity_normalizes_email():
    ses = FakeSES()

    status = ensure_ses_identity("  Farmer@Example.COM  ", ses=ses)

    assert status == "created"
    assert ses.calls == [{"EmailIdentity": "farmer@example.com"}]
