from pydantic import BaseModel

from app.models.swipe import SwipeDirection
from app.schemas.user import UserProfileResponse


class SwipeRequest(BaseModel):
    """Payload for recording a swipe."""

    target_id: int
    direction: SwipeDirection


class SwipeResponse(BaseModel):
    """Result of a swipe, including match status and matched user if mutual."""

    matched: bool
    user: UserProfileResponse | None = None
