from fastapi import APIRouter, Depends, HTTPException
from sqlalchemy.orm import Session

from app.api.deps import get_db
from app.api.schemas import StrategyOut
from app.db.models import Strategy
from app.engines.strategy.schema import StrategyConfig

router = APIRouter(tags=["strategies"])


@router.post("/strategies", response_model=StrategyOut, status_code=201)
def create_strategy(config: StrategyConfig, db: Session = Depends(get_db)):
    strategy = Strategy(
        name=config.name,
        config=config.model_dump(mode="json", by_alias=True),
        version=1,
        is_archived=False,
    )
    db.add(strategy)
    db.commit()
    db.refresh(strategy)
    return strategy


@router.get("/strategies", response_model=list[StrategyOut])
def list_strategies(include_archived: bool = False, db: Session = Depends(get_db)):
    query = db.query(Strategy)
    if not include_archived:
        query = query.filter(Strategy.is_archived.is_(False))
    return query.order_by(Strategy.created_at.desc()).all()


@router.get("/strategies/{strategy_id}", response_model=StrategyOut)
def get_strategy(strategy_id: int, db: Session = Depends(get_db)):
    strategy = db.get(Strategy, strategy_id)
    if strategy is None:
        raise HTTPException(status_code=404, detail="Strategy not found")
    return strategy


@router.put("/strategies/{strategy_id}", response_model=StrategyOut)
def update_strategy(strategy_id: int, config: StrategyConfig, db: Session = Depends(get_db)):
    strategy = db.get(Strategy, strategy_id)
    if strategy is None:
        raise HTTPException(status_code=404, detail="Strategy not found")

    strategy.name = config.name
    strategy.config = config.model_dump(mode="json", by_alias=True)
    strategy.version += 1  # D032: version auto-increments on edit
    db.commit()
    db.refresh(strategy)
    return strategy


@router.delete("/strategies/{strategy_id}", response_model=StrategyOut)
def archive_strategy(strategy_id: int, db: Session = Depends(get_db)):
    strategy = db.get(Strategy, strategy_id)
    if strategy is None:
        raise HTTPException(status_code=404, detail="Strategy not found")

    strategy.is_archived = True  # D021: soft-archive, never a real delete
    db.commit()
    db.refresh(strategy)
    return strategy
