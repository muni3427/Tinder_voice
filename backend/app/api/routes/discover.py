from fastapi import APIRouter, Depends, HTTPException, Query, status
from sqlalchemy import func, select
from sqlalchemy.orm import Session

from app.api.deps import get_current_user
from app.db.session import get_db
from app.models.swipe import Swipe
from app.models.user import User
from app.schemas.discover import DiscoverProfileResponse
from app.utils.geo import haversine_km

router = APIRouter(tags=["discover"])


@router.get("/discover", response_model=list[DiscoverProfileResponse])
def discover_profiles(
    min_age: int | None = Query(default=None, ge=18, le=120),
    max_age: int | None = Query(default=None, ge=18, le=120),
    gender: str | None = Query(default=None, min_length=1, max_length=50),
    max_distance_km: float | None = Query(default=None, gt=0),
    limit: int = Query(default=20, ge=1, le=50),
    current_user: User = Depends(get_current_user),
    db: Session = Depends(get_db),
) -> list[DiscoverProfileResponse]:
    """Return a batch of unswiped profiles matching age, gender, and distance filters."""
    if min_age is not None and max_age is not None and min_age > max_age:
        raise HTTPException(
            status_code=status.HTTP_422_UNPROCESSABLE_ENTITY,
            detail="min_age cannot be greater than max_age",
        )

    if max_distance_km is not None and (current_user.lat is None or current_user.lng is None):
        raise HTTPException(
            status_code=status.HTTP_400_BAD_REQUEST,
            detail="Current user location (lat, lng) is required to filter by distance",
        )

    swiped_target_ids = select(Swipe.target_id).where(Swipe.swiper_id == current_user.id)

    stmt = select(User).where(
        User.id != current_user.id,
        User.id.not_in(swiped_target_ids),
    )

    if min_age is not None:
        stmt = stmt.where(User.age >= min_age)
    if max_age is not None:
        stmt = stmt.where(User.age <= max_age)
    if gender is not None and gender.strip():
        stmt = stmt.where(func.lower(User.gender) == gender.strip().lower())
    if max_distance_km is not None:
        stmt = stmt.where(User.lat.is_not(None), User.lng.is_not(None))

    stmt = stmt.order_by(User.created_at.desc(), User.id.asc())
    candidates = db.scalars(stmt).all()

    results: list[DiscoverProfileResponse] = []
    for candidate in candidates:
        distance: float | None = None
        if (
            current_user.lat is not None
            and current_user.lng is not None
            and candidate.lat is not None
            and candidate.lng is not None
        ):
            distance = round(
                haversine_km(current_user.lat, current_user.lng, candidate.lat, candidate.lng),
                2,
            )

        if max_distance_km is not None:
            if distance is None or distance > max_distance_km:
                continue

        profile = DiscoverProfileResponse.model_validate(candidate)
        profile.distance_km = distance
        results.append(profile)
        if len(results) >= limit:
            break

    return results
