"""Seed script populating ~30 demo users around Bengaluru.

Run from /backend:
    python -m app.db.seed
"""

import random

from sqlalchemy import select

from app.core.security import hash_password
from app.db.session import SessionLocal
from app.models.user import User

BENGALURU_HUBS = [
    ("Indiranagar", 12.9784, 77.6408),
    ("Koramangala", 12.9352, 77.6245),
    ("HSR Layout", 12.9121, 77.6446),
    ("Jayanagar", 12.9308, 77.5838),
    ("Malleswaram", 13.0031, 77.5643),
    ("MG Road", 12.9756, 77.6066),
    ("Whitefield", 12.9698, 77.7500),
    ("Sadashivanagar", 13.0068, 77.5813),
    ("Ulsoor", 12.9817, 77.6285),
    ("JP Nagar", 12.9063, 77.5857),
]

SEED_PROFILES = [
    ("Aarav", 27, "man", "everyone", "Filter coffee, Cubbon Park runs, and indie gigs."),
    ("Ananya", 25, "woman", "everyone", "Third-wave coffee nerd and weekend pottery student."),
    ("Rohan", 29, "man", "woman", "Product designer who cooks way too much pasta."),
    ("Meera", 24, "woman", "man", "Bookstore browser, sunset chaser, dog person."),
    ("Kabir", 28, "man", "everyone", "Cycling around Nandi Hills at 5 AM."),
    ("Diya", 26, "woman", "everyone", "Architect into Brutalism, jazz, and street dosas."),
    ("Vikram", 31, "man", "woman", "Climbing at Equilibrium and making sourdough."),
    ("Ishita", 23, "woman", "man", "Film photography, synth-pop, and rainy evenings."),
    ("Siddharth", 30, "man", "everyone", "Founder by day, amateur mixologist by night."),
    ("Naina", 27, "woman", "everyone", "Yoga instructor who never says no to biryani."),
    ("Arjun", 26, "man", "woman", "Guitarist looking for someone to share playlists with."),
    ("Tara", 25, "woman", "everyone", "Plant parent to 14 succulents and counting."),
    ("Dev", 32, "man", "woman", "Trail runner, sci-fi reader, and espresso tinkerer."),
    ("Rhea", 24, "woman", "everyone", "UX researcher obsessed with ceramic mugs and travel."),
    ("Karan", 28, "man", "man", "Board game host and weekend badminton regular."),
    ("Sana", 26, "woman", "woman", "Illustrator sketching in Lalbagh every Sunday."),
    ("Nikhil", 29, "man", "everyone", "Data scientist who bakes Basque cheesecake."),
    ("Priya", 27, "woman", "man", "Classical dancer turned startup marketer."),
    ("Zoya", 25, "non-binary", "everyone", "Zine maker, vinyl collector, and matcha fan."),
    ("Aditya", 33, "man", "woman", "Restoring vintage bikes and hunting old bookstores."),
    ("Kavya", 26, "woman", "everyone", "Stand-up comedy fan and late-night chai lover."),
    ("Pranav", 28, "man", "woman", "Building robotics by day, stargazing on weekends."),
    ("Aditi", 24, "woman", "man", "Pastry chef who always brings extra croissants."),
    ("Varun", 30, "man", "everyone", "Marathoner, podcast addict, and homebrewer."),
    ("Maya", 27, "woman", "everyone", "Documentary buff and rooftop gardener."),
    ("Rahul", 25, "man", "woman", "Acoustic sessions, thrift shopping, and filter kaapi."),
    ("Shreya", 28, "woman", "man", "Marine biologist visiting Bengaluru for a year."),
    ("Sam", 26, "non-binary", "everyone", "Indie game dev and specialty tea explorer."),
    ("Tanvi", 29, "woman", "everyone", "Curating art pop-ups around Indiranagar."),
    ("Yash", 27, "man", "man", "Foodie mapping every momo stall in Koramangala."),
]


def seed_users() -> tuple[int, int]:
    """Insert ~30 demo users around Bengaluru if not already present."""
    rng = random.Random(42)
    default_hash = hash_password("password123")
    created = 0
    skipped = 0

    with SessionLocal() as db:
        for idx, (name, age, gender, interested_in, bio) in enumerate(SEED_PROFILES, start=1):
            email = f"{name.lower()}.{idx}@spark-demo.in"
            existing = db.scalar(select(User).where(User.email == email))
            if existing is not None:
                skipped += 1
                continue

            hub_name, base_lat, base_lng = BENGALURU_HUBS[(idx - 1) % len(BENGALURU_HUBS)]
            lat = round(base_lat + rng.uniform(-0.015, 0.015), 6)
            lng = round(base_lng + rng.uniform(-0.015, 0.015), 6)

            user = User(
                email=email,
                password_hash=default_hash,
                name=name,
                age=age,
                gender=gender,
                bio=f"{bio} ({hub_name})",
                interested_in=interested_in,
                photo_url=f"https://api.dicebear.com/9.x/adventurer/svg?seed={name}{idx}",
                lat=lat,
                lng=lng,
            )
            db.add(user)
            created += 1

        db.commit()

    return created, skipped


if __name__ == "__main__":
    created_count, skipped_count = seed_users()
    print(f"Seed complete: {created_count} created, {skipped_count} already existed.")
