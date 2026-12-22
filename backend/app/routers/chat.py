from typing import List, Optional
from fastapi import APIRouter, Depends, Query
from sqlalchemy.orm import Session

from app.auth import get_current_user
from app.config import settings
from app.database import get_db
from app.models import AIChatMessage, User
from app.schemas import ChatMessageOut, ChatRequest
from app.services.ai_service import generate_chat_reply

router = APIRouter(prefix="/api/chat", tags=["AI Academic Assistant"])


@router.get("/status")
def get_ai_status(current_user: User = Depends(get_current_user)):
    provider = settings.active_ai_provider()
    return {
        "provider": provider,
        "demo_mode": provider == "demo",
        "model": (
            settings.OPENAI_MODEL
            if provider == "openai"
            else (settings.GEMINI_MODEL if provider == "gemini" else "Contextual Demo Engine")
        ),
    }


@router.get("/history", response_model=List[ChatMessageOut])
def get_history(
    session_id: Optional[str] = Query("default"),
    db: Session = Depends(get_db),
    current_user: User = Depends(get_current_user),
):
    return (
        db.query(AIChatMessage)
        .filter(AIChatMessage.user_id == current_user.id, AIChatMessage.session_id == session_id)
        .order_by(AIChatMessage.created_at.asc())
        .all()
    )


@router.post("/message")
async def send_message(
    payload: ChatRequest,
    db: Session = Depends(get_db),
    current_user: User = Depends(get_current_user),
):
    result = await generate_chat_reply(
        db=db,
        user=current_user,
        user_message=payload.message.strip(),
        session_id=payload.session_id or "default",
    )
    return {
        "provider": result["provider"],
        "assistant_message": ChatMessageOut.model_validate(result["assistant_message"]),
    }


@router.delete("/history")
def clear_history(
    session_id: Optional[str] = Query("default"),
    db: Session = Depends(get_db),
    current_user: User = Depends(get_current_user),
):
    db.query(AIChatMessage).filter(
        AIChatMessage.user_id == current_user.id,
        AIChatMessage.session_id == session_id,
    ).delete()
    db.commit()
    return {"cleared": True}
