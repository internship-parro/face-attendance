from datetime import date, datetime
from typing import List, Optional

from pydantic import BaseModel, Field


class LoginRequest(BaseModel):
    username: str
    password: str


class TokenResponse(BaseModel):
    access_token: str
    token_type: str = "bearer"


class StaffCreate(BaseModel):
    staff_code: str = Field(..., min_length=1, max_length=64)
    full_name: str = Field(..., min_length=1, max_length=120)
    embeddings: List[List[float]] = Field(..., min_length=1)


class StaffSummary(BaseModel):
    id: int
    staff_code: str
    full_name: str
    sample_count: int
    created_at: datetime

    class Config:
        from_attributes = True


class DaySummary(BaseModel):
    date: date
    login_at: datetime
    logout_at: Optional[datetime]
    timestamps: List[datetime]
    visit_count: int


class StaffDetailResponse(BaseModel):
    id: int
    staff_code: str
    full_name: str
    sample_count: int
    created_at: datetime
    days: List[DaySummary]


class RecognizeRequest(BaseModel):
    embedding: List[float] = Field(..., min_length=128, max_length=128)


class RecognizeResponse(BaseModel):
    matched: bool
    staff_code: Optional[str] = None
    full_name: Optional[str] = None
    distance: Optional[float] = None
    logged_at: Optional[datetime] = None
    cooldown_skipped: bool = False