from datetime import datetime
from zoneinfo import ZoneInfo

from fastapi import APIRouter, Depends
from pydantic import BaseModel
from sqlalchemy.orm import Session

from app.api.deps import get_db
from app.core.config import settings as app_settings
from app.db.models import Setting

router = APIRouter(tags=["settings"])

IST = ZoneInfo("Asia/Kolkata")

DEFAULTS = {
    "default_capital": 1_000_000.0,
    "default_commission_pct": 0.03,
    "default_slippage_pct": 0.05,
    "rf_annual": 0.0,
}


class SettingsOut(BaseModel):
    default_capital: float
    default_commission_pct: float
    default_slippage_pct: float
    rf_annual: float
    upstox_api_key_masked: str
    upstox_token_status: str
    db_host: str
    db_name: str


class SettingsUpdate(BaseModel):
    default_capital: float | None = None
    default_commission_pct: float | None = None
    default_slippage_pct: float | None = None
    rf_annual: float | None = None


def _get_scalar(db: Session, key: str, default: float) -> float:
    row = db.get(Setting, key)
    if row is None or not row.value:
        return default
    return row.value.get("value", default)


def _set_scalar(db: Session, key: str, value: float) -> None:
    row = db.get(Setting, key)
    if row is None:
        db.add(Setting(key=key, value={"value": value}))
    else:
        row.value = {"value": value}


def _build_settings_out(db: Session) -> SettingsOut:
    token_row = db.get(Setting, "upstox_access_token")
    if token_row is not None and token_row.value:
        expires_at = datetime.fromisoformat(token_row.value["expires_at"])
        token_status = (
            f"valid until {expires_at.isoformat()}"
            if datetime.now(IST) < expires_at
            else "expired -- run 'python -m scripts.upstox_login'"
        )
    else:
        token_status = "not logged in"

    api_key = app_settings.upstox_api_key
    masked = ("*" * max(len(api_key) - 4, 0) + api_key[-4:]) if api_key else "(not set)"

    return SettingsOut(
        default_capital=_get_scalar(db, "default_capital", DEFAULTS["default_capital"]),
        default_commission_pct=_get_scalar(db, "default_commission_pct", DEFAULTS["default_commission_pct"]),
        default_slippage_pct=_get_scalar(db, "default_slippage_pct", DEFAULTS["default_slippage_pct"]),
        rf_annual=_get_scalar(db, "rf_annual", DEFAULTS["rf_annual"]),
        upstox_api_key_masked=masked,
        upstox_token_status=token_status,
        db_host=app_settings.postgres_host,
        db_name=app_settings.postgres_db,
    )


@router.get("/settings", response_model=SettingsOut)
def get_settings(db: Session = Depends(get_db)):
    return _build_settings_out(db)


@router.put("/settings", response_model=SettingsOut)
def update_settings(update: SettingsUpdate, db: Session = Depends(get_db)):
    if update.default_capital is not None:
        _set_scalar(db, "default_capital", update.default_capital)
    if update.default_commission_pct is not None:
        _set_scalar(db, "default_commission_pct", update.default_commission_pct)
    if update.default_slippage_pct is not None:
        _set_scalar(db, "default_slippage_pct", update.default_slippage_pct)
    if update.rf_annual is not None:
        _set_scalar(db, "rf_annual", update.rf_annual)
    db.commit()
    return _build_settings_out(db)
