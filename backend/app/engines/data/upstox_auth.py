from datetime import datetime, time, timedelta
from urllib.parse import urlencode
from zoneinfo import ZoneInfo

import requests
from sqlalchemy.orm import Session

from app.core.config import settings
from app.db.models import Setting

IST = ZoneInfo("Asia/Kolkata")
AUTH_DIALOG_URL = "https://api.upstox.com/v2/login/authorization/dialog"
TOKEN_URL = "https://api.upstox.com/v2/login/authorization/token"
SETTINGS_KEY = "upstox_access_token"
DAILY_RESET_TIME = time(3, 30)  # Upstox tokens invalidate daily at 3:30 AM IST


def get_authorization_url() -> str:
    params = {
        "response_type": "code",
        "client_id": settings.upstox_api_key,
        "redirect_uri": settings.upstox_redirect_uri,
    }
    return f"{AUTH_DIALOG_URL}?{urlencode(params)}"


def exchange_code_for_token(code: str) -> dict:
    data = {
        "code": code,
        "client_id": settings.upstox_api_key,
        "client_secret": settings.upstox_api_secret,
        "redirect_uri": settings.upstox_redirect_uri,
        "grant_type": "authorization_code",
    }
    headers = {"Content-Type": "application/x-www-form-urlencoded", "Accept": "application/json"}
    response = requests.post(TOKEN_URL, data=data, headers=headers, timeout=30)
    response.raise_for_status()
    return response.json()


def _next_daily_reset(now_ist: datetime) -> datetime:
    reset_today = now_ist.replace(
        hour=DAILY_RESET_TIME.hour, minute=DAILY_RESET_TIME.minute, second=0, microsecond=0
    )
    if now_ist < reset_today:
        return reset_today
    return reset_today + timedelta(days=1)


def store_access_token(session: Session, token_response: dict) -> None:
    access_token = token_response["access_token"]
    now_ist = datetime.now(IST)
    expires_at = _next_daily_reset(now_ist)

    value = {"access_token": access_token, "expires_at": expires_at.isoformat()}

    row = session.get(Setting, SETTINGS_KEY)
    if row is None:
        row = Setting(key=SETTINGS_KEY, value=value)
        session.add(row)
    else:
        row.value = value
    session.commit()


def get_valid_access_token(session: Session) -> str | None:
    row = session.get(Setting, SETTINGS_KEY)
    if row is None or not row.value:
        return None

    expires_at = datetime.fromisoformat(row.value["expires_at"])
    if datetime.now(IST) >= expires_at:
        return None

    return row.value["access_token"]
