from app.schemas.auth import LoginRequest, RegisterRequest, TokenResponse
from app.schemas.discover import DiscoverProfileResponse
from app.schemas.match import MatchResponse
from app.schemas.message import MessageResponse
from app.schemas.swipe import SwipeRequest, SwipeResponse
from app.schemas.user import UserProfileResponse, UserProfileUpdate

__all__ = [
    "RegisterRequest",
    "LoginRequest",
    "TokenResponse",
    "UserProfileResponse",
    "UserProfileUpdate",
    "DiscoverProfileResponse",
    "SwipeRequest",
    "SwipeResponse",
    "MatchResponse",
    "MessageResponse",
]
