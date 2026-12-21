from fastapi import APIRouter, Depends, HTTPException, Query, status
from sqlalchemy import or_, select
from sqlalchemy.orm import Session

from app.api.deps import get_current_user
from app.api.routes.chat import manager
from app.db.session import get_db
from app.models.match import Match
from app.models.message import Message
from app.models.user import User
from app.schemas.match import MatchResponse
from app.schemas.message import MessageResponse
from app.schemas.user import UserProfileResponse
from app.services.ai_match import generate_match_reply

router = APIRouter(tags=["matches"])


@router.get("/matches", response_model=list[MatchResponse])
def list_matches(
    current_user: User = Depends(get_current_user),
    db: Session = Depends(get_db),
) -> list[MatchResponse]:
    """Return all matches for the authenticated user."""
    matches = db.scalars(
        select(Match)
        .where(or_(Match.user_a == current_user.id, Match.user_b == current_user.id))
        .order_by(Match.created_at.desc(), Match.id.desc())
    ).all()

    if not matches:
        return []

    other_user_ids = [
        match.user_b if match.user_a == current_user.id else match.user_a
        for match in matches
    ]
    users_by_id = {
        user.id: user
        for user in db.scalars(select(User).where(User.id.in_(other_user_ids))).all()
    }

    response: list[MatchResponse] = []
    for match in matches:
        other_id = match.user_b if match.user_a == current_user.id else match.user_a
        other_user = users_by_id.get(other_id)
        if other_user is None:
            continue
        response.append(
            MatchResponse(
                id=match.id,
                user=UserProfileResponse.model_validate(other_user),
                created_at=match.created_at,
            )
        )
    return response


@router.get("/matches/{match_id}/messages", response_model=list[MessageResponse])
def get_match_messages(
    match_id: int,
    limit: int = Query(default=100, ge=1, le=500),
    offset: int = Query(default=0, ge=0),
    current_user: User = Depends(get_current_user),
    db: Session = Depends(get_db),
) -> list[MessageResponse]:
    """Return chronological message history for a match the user belongs to."""
    match = db.get(Match, match_id)
    if match is None:
        raise HTTPException(
            status_code=status.HTTP_404_NOT_FOUND,
            detail="Match not found",
        )

    if current_user.id not in (match.user_a, match.user_b):
        raise HTTPException(
            status_code=status.HTTP_403_FORBIDDEN,
            detail="You are not a participant in this match",
        )

    messages = db.scalars(
        select(Message)
        .where(Message.match_id == match_id)
        .order_by(Message.created_at.asc(), Message.id.asc())
        .offset(offset)
        .limit(limit)
    ).all()

    return [MessageResponse.model_validate(msg) for msg in messages]


@router.post("/matches/{match_id}/ai-reply", response_model=MessageResponse)
async def create_ai_match_reply(
    match_id: int,
    current_user: User = Depends(get_current_user),
    db: Session = Depends(get_db),
) -> MessageResponse:
    """Generate and persist an Ollama reply from the matched user."""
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

    await manager.broadcast(
        match_id,
        {"type": "typing", "user_id": other_user.id, "is_typing": True},
    )
    try:
        recent_messages = db.scalars(
            select(Message)
            .where(Message.match_id == match_id)
            .order_by(Message.created_at.asc(), Message.id.asc())
        ).all()
        reply_text = await generate_match_reply(current_user, other_user, recent_messages)
    except RuntimeError as exc:
        await manager.broadcast(
            match_id,
            {"type": "typing", "user_id": other_user.id, "is_typing": False},
        )
        raise HTTPException(status_code=status.HTTP_502_BAD_GATEWAY, detail=str(exc))

    await manager.broadcast(
        match_id,
        {"type": "typing", "user_id": other_user.id, "is_typing": False},
    )

    reply_msg = Message(match_id=match_id, sender_id=other_user.id, text=reply_text)
    db.add(reply_msg)
    db.commit()
    db.refresh(reply_msg)

    serialized = MessageResponse.model_validate(reply_msg).model_dump(mode="json")
    serialized["type"] = "message"
    await manager.broadcast(match_id, serialized)
    return MessageResponse.model_validate(reply_msg)
