from datetime import datetime

from pydantic import BaseModel, ConfigDict


class MessageResponse(BaseModel):
    """Serialized chat message."""

    model_config = ConfigDict(from_attributes=True)

    id: int
    match_id: int
    sender_id: int
    text: str
    created_at: datetime
