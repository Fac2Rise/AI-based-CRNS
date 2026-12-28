import os
from pathlib import Path

from dotenv import load_dotenv

load_dotenv(Path(__file__).resolve().parent.parent / ".env")

VALID_MODES = ("pre_ceremony", "live")


def get_app_mode() -> str:
    mode = os.getenv("APP_MODE", "pre_ceremony").strip().lower()
    if mode not in VALID_MODES:
        raise ValueError(
            f"Invalid APP_MODE '{mode}'. Must be one of: {', '.join(VALID_MODES)}"
        )
    return mode


def _parse_rtsp_source(raw_value: str):
    # Allow integer webcam index (e.g. "0") or RTSP URL string
    raw_value = raw_value.strip()
    return int(raw_value) if raw_value.isdigit() else raw_value


def _normalize_bearer_token(raw_value: str) -> str:
    token = raw_value.strip()
    if token.lower().startswith("bearer "):
        token = token[7:].strip()
    return token


APP_MODE = get_app_mode()

REDIS_HOST = os.getenv("REDIS_HOST", "redis")
REDIS_PORT = int(os.getenv("REDIS_PORT", "6379"))
BACKEND_URL = os.getenv("BACKEND_URL", "http://backend:8080").rstrip("/")
BACKEND_JWT_TOKEN = _normalize_bearer_token(os.getenv("BACKEND_JWT_TOKEN", ""))

RTSP_URL = _parse_rtsp_source(os.getenv("RTSP_URL", "0"))
RECOGNITION_THRESHOLD = float(os.getenv("RECOGNITION_THRESHOLD", "0.45"))
COOLDOWN_SECONDS = float(os.getenv("COOLDOWN_SECONDS", "4.0"))

INSIGHTFACE_MODEL = os.getenv("INSIGHTFACE_MODEL", "buffalo_s")
INSIGHTFACE_CTX_ID = int(os.getenv("INSIGHTFACE_CTX_ID", "-1"))
