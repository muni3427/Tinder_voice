from datetime import datetime

from pydantic import BaseModel, ConfigDict, Field, field_validator


class UserProfileResponse(BaseModel):
    """Public/authenticated user profile representation."""

    model_config = ConfigDict(from_attributes=True)

    id: int
    email: str
    name: str
    age: int
    gender: str
    bio: str | None = None
    interested_in: str
    photo_url: str | None = None
    lat: float | None = None
    lng: float | None = None
    created_at: datetime


class UserProfileUpdate(BaseModel):
    """Fields allowed when updating the authenticated user's profile."""

    name: str | None = Field(default=None, min_length=1, max_length=100)
    age: int | None = Field(default=None, ge=18, le=120)
    gender: str | None = Field(default=None, min_length=1, max_length=50)
    bio: str | None = Field(default=None, max_length=1000)
    interested_in: str | None = Field(default=None, min_length=1, max_length=50)
    photo_url: str | None = Field(default=None, max_length=500)
    lat: float | None = Field(default=None, ge=-90.0, le=90.0)
    lng: float | None = Field(default=None, ge=-180.0, le=180.0)

    @field_validator("name", "gender", "interested_in")
    @classmethod
    def strip_non_empty(cls, value: str | None) -> str | None:
        if value is None:
            return None
        cleaned = value.strip()
        if not cleaned:
            raise ValueError("Field cannot be blank")
        return cleaned
