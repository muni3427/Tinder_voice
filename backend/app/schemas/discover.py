from app.schemas.user import UserProfileResponse


class DiscoverProfileResponse(UserProfileResponse):
    """Candidate profile returned by /discover, with optional distance in km."""

    distance_km: float | None = None
