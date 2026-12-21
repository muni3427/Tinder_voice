import base64

from fastapi import APIRouter, Depends, File, HTTPException, UploadFile, status
from sqlalchemy import select
from sqlalchemy.orm import Session

from app.api.deps import get_current_user
from app.api.routes.chat import manager
from app.core.config import settings
from app.db.session import get_db
from app.models.match import Match
from app.models.message import Message
from app.models.user import User
from app.schemas.message import MessageResponse
from app.services.ai_match import deepgram_stt, deepgram_tts, generate_match_reply

router = APIRouter(prefix="/voice", tags=["voice"])


def _get_match_participants(
    db: Session, match_id: int, current_user: User
) -> tuple[Match, User]:
    match = db.get(Match, match_id)
    if match is None:
        raise HTTPException(status_code=status.HTTP_404_NOT_FOUND, detail="Match not found")
    if current_user.id not in (match.user_a, match.user_b):
        raise HTTPException(
            status_code=status.HTTP_403_FORBIDDEN,
            detail="You are not a participant in this match",
        )
    other_id = match.user_b if match.user_a == current_user.id else match.user_a
    other_user = db.get(User, other_id)
    if other_user is None:
        raise HTTPException(status_code=status.HTTP_404_NOT_FOUND, detail="Match user not found")
    return match, other_user


@router.post("/transcribe")
async def transcribe_audio(
    file: UploadFile = File(...),
    current_user: User = Depends(get_current_user),
) -> dict[str, str]:
    """Transcribe an audio clip using Deepgram's Nova-2 model."""
    if not settings.deepgram_api_key.strip():
        raise HTTPException(
            status_code=status.HTTP_503_SERVICE_UNAVAILABLE,
            detail="DEEPGRAM_API_KEY is not configured on the server",
        )

    audio_bytes = await file.read()
    if not audio_bytes:
        raise HTTPException(
            status_code=status.HTTP_400_BAD_REQUEST,
            detail="Empty audio payload",
        )

    try:
        transcript = await deepgram_stt(audio_bytes, file.content_type or "audio/webm")
    except RuntimeError as exc:
        raise HTTPException(status_code=status.HTTP_502_BAD_GATEWAY, detail=str(exc))
    return {"transcript": transcript}


@router.post("/talk/{match_id}")
async def talk_with_match(
    match_id: int,
    file: UploadFile = File(...),
    current_user: User = Depends(get_current_user),
    db: Session = Depends(get_db),
) -> dict:
    """Transcribe user's voice via Deepgram, reply via Ollama as match, and synthesize voice."""
    if not settings.deepgram_api_key.strip():
        raise HTTPException(
            status_code=status.HTTP_503_SERVICE_UNAVAILABLE,
            detail="DEEPGRAM_API_KEY is not configured on the server",
        )

    _, other_user = _get_match_participants(db, match_id, current_user)
    audio_bytes = await file.read()
    if not audio_bytes:
        raise HTTPException(status_code=status.HTTP_400_BAD_REQUEST, detail="Empty audio payload")

    try:
        user_text = await deepgram_stt(audio_bytes, file.content_type or "audio/webm")
    except RuntimeError as exc:
        raise HTTPException(status_code=status.HTTP_502_BAD_GATEWAY, detail=str(exc))

    if not user_text:
        return {
            "user_message": None,
            "reply_message": None,
            "audio_base64": None,
            "audio_mime": None,
        }

    user_msg = Message(match_id=match_id, sender_id=current_user.id, text=user_text)
    db.add(user_msg)
    db.commit()
    db.refresh(user_msg)
    user_payload = MessageResponse.model_validate(user_msg).model_dump(mode="json")
    user_payload["type"] = "message"
    await manager.broadcast(match_id, user_payload)

    recent_messages = db.scalars(
        select(Message)
        .where(Message.match_id == match_id)
        .order_by(Message.created_at.asc(), Message.id.asc())
    ).all()

    try:
        reply_text = await generate_match_reply(current_user, other_user, recent_messages)
    except RuntimeError as exc:
        raise HTTPException(status_code=status.HTTP_502_BAD_GATEWAY, detail=str(exc))

    reply_msg = Message(match_id=match_id, sender_id=other_user.id, text=reply_text)
    db.add(reply_msg)
    db.commit()
    db.refresh(reply_msg)
    reply_payload = MessageResponse.model_validate(reply_msg).model_dump(mode="json")
    reply_payload["type"] = "message"
    await manager.broadcast(match_id, reply_payload)

    tts_bytes = await deepgram_tts(reply_text, other_user.gender)
    audio_b64 = base64.b64encode(tts_bytes).decode("ascii") if tts_bytes else None

    return {
        "user_message": user_payload,
        "reply_message": reply_payload,
        "audio_base64": audio_b64,
        "audio_mime": "audio/mpeg" if audio_b64 else None,
    }
