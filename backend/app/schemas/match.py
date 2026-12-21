from datetime import datetime

from pydantic import BaseModel, ConfigDict

from app.schemas.user import UserProfileResponse


class MatchResponse(BaseModel):
    """Match record paired with the other user's profile."""

    model_config = ConfigDict(from_attributes=True)

    id: int
    user: UserProfileResponse
    created_at: datetime
