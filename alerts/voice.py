import hashlib
import os

from alerts.messages import build_speech, resolve_language

PRESIGN_EXPIRY_SECONDS = 3600


def _get_audio_bucket() -> str:
    """Return configured S3 audio bucket or raise ValueError if missing."""
    bucket = os.environ.get("AUDIO_BUCKET")
    if not bucket:
        raise ValueError("AUDIO_BUCKET environment variable is not set")
    return bucket


def _get_polly_client():
    import boto3

    return boto3.client("polly")


def _get_s3_client():
    import boto3
    from botocore.config import Config

    return boto3.client(
        "s3",
        config=Config(
            signature_version="s3v4",
            s3={"addressing_style": "virtual"},
        ),
    )


def speech_language(farm: dict | None) -> str:
    """Return 'en' when farm resolves to English, otherwise 'hi'."""
    if not farm:
        return "hi"
    return "en" if resolve_language(farm) == "en" else "hi"


def audio_key(result: dict, farm: dict | None = None) -> str:
    """Return deterministic S3 object key for the alert audio."""
    farm_id = result.get("farmId")
    if not isinstance(farm_id, str) or not farm_id.strip():
        raise ValueError(f"Invalid farmId: {farm_id!r}")
    lang = speech_language(farm)
    speech = build_speech(result, lang)
    digest = hashlib.sha256(speech.encode("utf-8")).hexdigest()[:16]
    return f"audio/{farm_id}/{digest}.mp3"


def get_audio_url(key: str, s3=None) -> str:
    """Generate a presigned GET URL for an audio object in AUDIO_BUCKET."""
    bucket = _get_audio_bucket()
    client = _get_s3_client() if s3 is None else s3
    return client.generate_presigned_url(
        "get_object",
        Params={"Bucket": bucket, "Key": key},
        ExpiresIn=PRESIGN_EXPIRY_SECONDS,
    )


def make_audio(
    result: dict, polly=None, s3=None, farm: dict | None = None
) -> str:
    """Synthesize speech with Polly, upload MP3 to S3, and return presigned URL."""
    bucket = _get_audio_bucket()
    lang = speech_language(farm)
    speech = build_speech(result, lang)
    key = audio_key(result, farm)
    language_code = "en-IN" if lang == "en" else "hi-IN"

    polly_client = _get_polly_client() if polly is None else polly
    s3_client = _get_s3_client() if s3 is None else s3

    response = polly_client.synthesize_speech(
        Text=speech,
        VoiceId="Kajal",
        Engine="neural",
        LanguageCode=language_code,
        OutputFormat="mp3",
    )
    body = response["AudioStream"].read()
    s3_client.put_object(
        Bucket=bucket,
        Key=key,
        Body=body,
        ContentType="audio/mpeg",
    )
    return get_audio_url(key, s3_client)


def get_audio_bytes(
    result: dict, s3=None, farm: dict | None = None
) -> bytes:
    """Download the synthesized MP3 audio bytes for result from S3."""
    bucket = _get_audio_bucket()
    key = audio_key(result, farm)
    client = _get_s3_client() if s3 is None else s3
    return client.get_object(Bucket=bucket, Key=key)["Body"].read()
