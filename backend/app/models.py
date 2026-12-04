from datetime import datetime, timezone

from sqlalchemy import Column, Date, DateTime, ForeignKey, Integer, String, Text
from sqlalchemy.orm import relationship

from .db import Base


def utc_now():
    return datetime.now(timezone.utc)


def today_utc():
    return datetime.now(timezone.utc).date()


class Staff(Base):
    __tablename__ = "staff"

    id = Column(Integer, primary_key=True, index=True)
    staff_code = Column(String(64), unique=True, index=True, nullable=False)
    full_name = Column(String(120), nullable=False)
    created_at = Column(DateTime(timezone=True), default=utc_now, nullable=False)

    samples = relationship("FaceSample", back_populates="staff", cascade="all, delete-orphan")
    logs = relationship("AttendanceLog", back_populates="staff", cascade="all, delete-orphan")


class FaceSample(Base):
    __tablename__ = "face_samples"

    id = Column(Integer, primary_key=True, index=True)
    staff_id = Column(Integer, ForeignKey("staff.id", ondelete="CASCADE"), nullable=False, index=True)
    embedding_json = Column(Text, nullable=False)
    created_at = Column(DateTime(timezone=True), default=utc_now, nullable=False)

    staff = relationship("Staff", back_populates="samples")


class AttendanceLog(Base):
    __tablename__ = "attendance_logs"

    id = Column(Integer, primary_key=True, index=True)
    staff_id = Column(Integer, ForeignKey("staff.id", ondelete="CASCADE"), nullable=False, index=True)
    logged_at = Column(DateTime(timezone=True), default=utc_now, nullable=False, index=True)
    log_date = Column(Date, default=today_utc, nullable=False, index=True)

    staff = relationship("Staff", back_populates="logs")