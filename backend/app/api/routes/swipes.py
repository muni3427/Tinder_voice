from fastapi import APIRouter, Depends, HTTPException, status
from sqlalchemy import select
from sqlalchemy.exc import IntegrityError
from sqlalchemy.orm import Session

from app.api.deps import get_current_user
from app.db.session import get_db
from app.models.match import Match
from app.models.swipe import Swipe, SwipeDirection
from app.models.user import User
from app.schemas.swipe import SwipeRequest, SwipeResponse
from app.schemas.user import UserProfileResponse

router = APIRouter(tags=["swipes"])


@router.post("/swipe", response_model=SwipeResponse)
def swipe_user(
    payload: SwipeRequest,
    current_user: User = Depends(get_current_user),
    db: Session = Depends(get_db),
) -> SwipeResponse:
    """Record a like or dislike and create a match if the like is mutual."""
    if payload.target_id == current_user.id:
        raise HTTPException(
            status_code=status.HTTP_400_BAD_REQUEST,
            detail="Cannot swipe on yourself",
        )

    target_user = db.get(User, payload.target_id)
    if target_user is None:
        raise HTTPException(
            status_code=status.HTTP_404_NOT_FOUND,
            detail="Target user not found",
        )

    existing_swipe = db.scalar(
        select(Swipe).where(
            Swipe.swiper_id == current_user.id,
            Swipe.target_id == payload.target_id,
        )
    )
    if existing_swipe is not None:
        raise HTTPException(
            status_code=status.HTTP_409_CONFLICT,
            detail="Already swiped on this user",
        )

    swipe = Swipe(
        swiper_id=current_user.id,
        target_id=payload.target_id,
        direction=payload.direction,
    )
    db.add(swipe)

    matched = False
    if payload.direction == SwipeDirection.like:
        reciprocal_like = db.scalar(
            select(Swipe).where(
                Swipe.swiper_id == payload.target_id,
                Swipe.target_id == current_user.id,
                Swipe.direction == SwipeDirection.like,
            )
        )
        if reciprocal_like is not None:
            user_a, user_b = sorted((current_user.id, payload.target_id))
            existing_match = db.scalar(
                select(Match).where(Match.user_a == user_a, Match.user_b == user_b)
            )
            if existing_match is None:
                db.add(Match(user_a=user_a, user_b=user_b))
            matched = True

    try:
        db.commit()
    except IntegrityError:
        db.rollback()
        raise HTTPException(
            status_code=status.HTTP_409_CONFLICT,
            detail="Swipe or match conflict",
        )

    return SwipeResponse(
        matched=matched,
        user=UserProfileResponse.model_validate(target_user) if matched else None,
    )
