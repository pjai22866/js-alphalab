from fastapi import FastAPI
from fastapi.middleware.cors import CORSMiddleware
from sqlalchemy import create_engine, text

from app.api import candles, data_jobs, runs, settings as settings_router, strategies, trades, universes
from app.core.config import settings

app = FastAPI(title="J's AlphaLab API")

app.add_middleware(
    CORSMiddleware,
    allow_origins=["http://localhost:3000"],
    allow_methods=["*"],
    allow_headers=["*"],
)

app.include_router(strategies.router)
app.include_router(runs.router)
app.include_router(trades.router)
app.include_router(data_jobs.router)
app.include_router(settings_router.router)
app.include_router(candles.router)
app.include_router(universes.router)

engine = create_engine(settings.database_url)


@app.get("/health")
def health():
    try:
        with engine.connect() as conn:
            conn.execute(text("SELECT 1"))
        db_status = "ok"
    except Exception as exc:
        db_status = f"error: {exc}"

    return {"status": "ok", "db": db_status}
