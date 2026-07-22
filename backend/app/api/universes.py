from fastapi import APIRouter, Depends
from pydantic import BaseModel
from sqlalchemy import func
from sqlalchemy.orm import Session

from app.api.deps import get_db
from app.db.models import Symbol

router = APIRouter(tags=["universes"])

# Maps an asset_class to the universe identifier stored in StrategyConfig.universe
# and a display label. V1 only ever seeds "equity" (Nifty 500, D042) -- any other
# asset_class that shows up later falls back to a generic label until it gets its
# own proper universe entry here.
UNIVERSE_BY_ASSET_CLASS: dict[str, tuple[str, str]] = {
    "equity": ("nifty500", "Nifty 500"),
}


class UniverseOut(BaseModel):
    key: str
    label: str
    asset_class: str
    symbol_count: int


@router.get("/universes", response_model=list[UniverseOut])
def list_universes(db: Session = Depends(get_db)):
    rows = db.query(Symbol.asset_class, func.count(Symbol.id)).group_by(Symbol.asset_class).all()

    result = []
    for asset_class, count in rows:
        key, label = UNIVERSE_BY_ASSET_CLASS.get(asset_class, (asset_class, asset_class.capitalize()))
        result.append(UniverseOut(key=key, label=label, asset_class=asset_class, symbol_count=count))
    return result
