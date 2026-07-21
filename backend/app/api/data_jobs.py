from fastapi import APIRouter, Depends, HTTPException
from sqlalchemy.orm import Session

from app.api.deps import get_db
from app.api.schemas import DataJobOut
from app.db.models import DataJob

router = APIRouter(tags=["data-jobs"])


@router.get("/data-jobs", response_model=list[DataJobOut])
def list_data_jobs(db: Session = Depends(get_db)):
    return db.query(DataJob).order_by(DataJob.created_at.desc()).all()


@router.get("/data-jobs/{job_id}", response_model=DataJobOut)
def get_data_job(job_id: int, db: Session = Depends(get_db)):
    job = db.get(DataJob, job_id)
    if job is None:
        raise HTTPException(status_code=404, detail="Data job not found")
    return job
