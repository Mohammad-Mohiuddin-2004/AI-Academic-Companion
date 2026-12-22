from datetime import date
from typing import List
from fastapi import APIRouter, Depends, status
from sqlalchemy.orm import Session

from app.auth import get_current_user
from app.database import get_db
from app.models import MoodEntry, StressCheckIn, User
from app.schemas import WellbeingCheckInCreate, WellbeingCheckInOut
from app.services.ai_service import generate_wellbeing_advice
from app.services.recommendation import compute_recommendations

router = APIRouter(prefix="/api/wellbeing", tags=["Well-being"])


@router.get("/checkins", response_model=List[WellbeingCheckInOut])
def list_checkins(
    db: Session = Depends(get_db),
    current_user: User = Depends(get_current_user),
):
    return (
        db.query(StressCheckIn)
        .filter(StressCheckIn.user_id == current_user.id)
        .order_by(StressCheckIn.created_at.desc())
        .limit(30)
        .all()
    )


@router.post("/checkins", response_model=WellbeingCheckInOut, status_code=status.HTTP_201_CREATED)
def create_checkin(
    payload: WellbeingCheckInCreate,
    db: Session = Depends(get_db),
    current_user: User = Depends(get_current_user),
):
    today = date.today()
    advice = generate_wellbeing_advice(
        payload.condition,
        payload.stress_level,
        payload.energy_level,
        payload.sleep_hours,
        payload.workload_level,
    )

    mood = MoodEntry(
        user_id=current_user.id,
        date=today,
        condition=payload.condition,
        mood_score=payload.mood_score,
        energy_level=payload.energy_level,
        sleep_hours=payload.sleep_hours,
        journal=(payload.journal or "").strip(),
    )
    checkin = StressCheckIn(
        user_id=current_user.id,
        date=today,
        condition=payload.condition,
        stress_level=payload.stress_level,
        workload_level=payload.workload_level,
        energy_level=payload.energy_level,
        sleep_hours=payload.sleep_hours,
        journal=(payload.journal or "").strip(),
        recommendation=advice,
    )
    db.add(mood)
    db.add(checkin)

    # Sync user's live energy level so recommendations immediately adapt
    current_user.current_energy_level = payload.energy_level
    db.commit()
    db.refresh(checkin)

    compute_recommendations(db, current_user)
    return checkin
