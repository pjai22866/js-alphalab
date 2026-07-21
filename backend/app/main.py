from fastapi import FastAPI
from sqlalchemy import create_engine, text

from app.core.config import settings

app = FastAPI(title="J's AlphaLab API")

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
