import json
from collections import defaultdict
from datetime import date, datetime, timedelta, timezone
from typing import List
from zoneinfo import ZoneInfo

from fastapi import Depends, FastAPI, HTTPException, status
from fastapi.middleware.cors import CORSMiddleware
from sqlalchemy.orm import Session

from .auth import create_access_token, require_admin, verify_admin_credentials
from .config import settings
from .db import Base, engine, get_db
from .matching import find_best_match
from .models import AttendanceLog, FaceSample, Staff
from .schemas import (
    DaySummary,
    LoginRequest,
    RecognizeRequest,
    RecognizeResponse,
    StaffCreate,
    StaffDetailResponse,
    StaffSummary,
    TokenResponse,
)

Base.metadata.create_all(bind=engine)

app = FastAPI(title="Face Attendance API")

app.add_middleware(
    CORSMiddleware,
    allow_origins=[settings.frontend_origin],
    allow_methods=["*"],
    allow_headers=["*"],
)

LOCAL_TZ = ZoneInfo("Asia/Kolkata")


def as_utc(dt: datetime) -> datetime:
    if dt.tzinfo is None:
        return dt.replace(tzinfo=timezone.utc)
    return dt.astimezone(timezone.utc)


def local_date_from_utc(dt: datetime) -> date:
    return as_utc(dt).astimezone(LOCAL_TZ).date()


@app.get("/api/health")
def health():
    return {"status": "ok"}


@app.post("/api/auth/login", response_model=TokenResponse)
def login(payload: LoginRequest):
    if not verify_admin_credentials(payload.username, payload.password):
        raise HTTPException(
            status_code=status.HTTP_401_UNAUTHORIZED,
            detail="Invalid username or password",
        )
    token = create_access_token(subject=payload.username)
    return TokenResponse(access_token=token)


@app.get("/api/staff", response_model=List[StaffSummary])
def list_staff(_: str = Depends(require_admin), db: Session = Depends(get_db)):
    staff_rows = db.query(Staff).order_by(Staff.id.asc()).all()
    return [
        StaffSummary(
            id=s.id,
            staff_code=s.staff_code,
            full_name=s.full_name,
            sample_count=len(s.samples),
            created_at=as_utc(s.created_at),
        )
        for s in staff_rows
    ]


@app.post("/api/staff", response_model=StaffSummary, status_code=status.HTTP_201_CREATED)
def create_staff(
    payload: StaffCreate,
    _: str = Depends(require_admin),
    db: Session = Depends(get_db),
):
    existing = db.query(Staff).filter(Staff.staff_code == payload.staff_code.strip()).first()
    if existing:
        raise HTTPException(status_code=400, detail="Staff ID already exists")

    for emb in payload.embeddings:
        if len(emb) != 128:
            raise HTTPException(status_code=400, detail="Each face sample must have 128 numbers")

    staff = Staff(staff_code=payload.staff_code.strip(), full_name=payload.full_name.strip())
    db.add(staff)
    db.flush()

    for emb in payload.embeddings:
        db.add(FaceSample(staff_id=staff.id, embedding_json=json.dumps(emb)))

    db.commit()
    db.refresh(staff)

    return StaffSummary(
        id=staff.id,
        staff_code=staff.staff_code,
        full_name=staff.full_name,
        sample_count=len(staff.samples),
        created_at=as_utc(staff.created_at),
    )


@app.get("/api/staff/{staff_id}", response_model=StaffDetailResponse)
def get_staff_details(
    staff_id: int,
    _: str = Depends(require_admin),
    db: Session = Depends(get_db),
):
    staff = db.query(Staff).filter(Staff.id == staff_id).first()
    if not staff:
        raise HTTPException(status_code=404, detail="Staff member not found")

    logs = (
        db.query(AttendanceLog)
        .filter(AttendanceLog.staff_id == staff.id)
        .order_by(AttendanceLog.logged_at.asc())
        .all()
    )

    by_day = defaultdict(list)
    for log in logs:
        utc_ts = as_utc(log.logged_at)
        day_key = local_date_from_utc(utc_ts)
        by_day[day_key].append(utc_ts)

    days: List[DaySummary] = []
    for day in sorted(by_day.keys(), reverse=True):
        times = sorted(by_day[day])
        login_at = times[0]
        logout_at = times[-1] if len(times) > 1 else None
        days.append(
            DaySummary(
                date=day,
                login_at=login_at,
                logout_at=logout_at,
                timestamps=times,
                visit_count=len(times),
            )
        )

    return StaffDetailResponse(
        id=staff.id,
        staff_code=staff.staff_code,
        full_name=staff.full_name,
        sample_count=len(staff.samples),
        created_at=as_utc(staff.created_at),
        days=days,
    )


@app.delete("/api/staff/{staff_id}", status_code=status.HTTP_204_NO_CONTENT)
def delete_staff(
    staff_id: int,
    _: str = Depends(require_admin),
    db: Session = Depends(get_db),
):
    staff = db.query(Staff).filter(Staff.id == staff_id).first()
    if not staff:
        raise HTTPException(status_code=404, detail="Staff member not found")
    db.delete(staff)
    db.commit()


@app.post("/api/recognize", response_model=RecognizeResponse)
def recognize_face(payload: RecognizeRequest, db: Session = Depends(get_db)):
    try:
        match = find_best_match(db, payload.embedding)
    except ValueError as exc:
        raise HTTPException(status_code=400, detail=str(exc))

    if match is None:
        return RecognizeResponse(matched=False)

    staff, distance = match
    now = datetime.now(timezone.utc)
    cutoff = now - timedelta(seconds=settings.cooldown_seconds)

    recent_log = (
        db.query(AttendanceLog)
        .filter(AttendanceLog.staff_id == staff.id, AttendanceLog.logged_at >= cutoff)
        .order_by(AttendanceLog.logged_at.desc())
        .first()
    )

    if recent_log:
        return RecognizeResponse(
            matched=True,
            staff_code=staff.staff_code,
            full_name=staff.full_name,
            distance=round(distance, 4),
            logged_at=as_utc(recent_log.logged_at),
            cooldown_skipped=True,
        )

    log_entry = AttendanceLog(
        staff_id=staff.id,
        logged_at=now,
        log_date=now.date(),
    )
    db.add(log_entry)
    db.commit()
    db.refresh(log_entry)

    return RecognizeResponse(
        matched=True,
        staff_code=staff.staff_code,
        full_name=staff.full_name,
        distance=round(distance, 4),
        logged_at=as_utc(log_entry.logged_at),
        cooldown_skipped=False,
    )