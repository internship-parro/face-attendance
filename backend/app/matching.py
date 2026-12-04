import json
from typing import List, Optional, Tuple

import numpy as np
from sqlalchemy.orm import Session

from .config import settings
from .models import FaceSample, Staff


def find_best_match(db: Session, query_embedding: List[float]) -> Optional[Tuple[Staff, float]]:
    query_vec = np.asarray(query_embedding, dtype=np.float32)
    if query_vec.ndim != 1 or query_vec.shape[0] != 128:
        raise ValueError("Embedding must be a list of 128 numbers")

    rows = (
        db.query(FaceSample, Staff)
        .join(Staff, FaceSample.staff_id == Staff.id)
        .all()
    )
    if not rows:
        return None

    best_staff: Optional[Staff] = None
    best_distance = float("inf")

    for sample, staff in rows:
        stored_vec = np.asarray(json.loads(sample.embedding_json), dtype=np.float32)
        if stored_vec.shape != (128,):
            continue
        dist = float(np.linalg.norm(query_vec - stored_vec))
        if dist < best_distance:
            best_distance = dist
            best_staff = staff

    if best_staff is not None and best_distance <= settings.match_threshold:
        return best_staff, best_distance

    return None