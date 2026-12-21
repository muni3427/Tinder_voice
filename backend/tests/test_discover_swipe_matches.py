import os
import sys
import unittest
from pathlib import Path

os.environ["DATABASE_URL"] = "sqlite://"

from fastapi.testclient import TestClient
from sqlalchemy import create_engine
from sqlalchemy.orm import sessionmaker
from sqlalchemy.pool import StaticPool

BACKEND_DIR = Path(__file__).resolve().parents[1]
if str(BACKEND_DIR) not in sys.path:
    sys.path.insert(0, str(BACKEND_DIR))

from app.db.base import Base  # noqa: E402
from app.db.session import get_db  # noqa: E402
from app.main import app  # noqa: E402


class DiscoverSwipeMatchesTests(unittest.TestCase):
    @classmethod
    def setUpClass(cls) -> None:
        cls.engine = create_engine(
            "sqlite://",
            connect_args={"check_same_thread": False},
            poolclass=StaticPool,
        )
        cls.TestingSessionLocal = sessionmaker(
            autocommit=False, autoflush=False, bind=cls.engine
        )
        Base.metadata.create_all(bind=cls.engine)

        def override_get_db():
            db = cls.TestingSessionLocal()
            try:
                yield db
            finally:
                db.close()

        app.dependency_overrides[get_db] = override_get_db
        cls.client = TestClient(app)

    @classmethod
    def tearDownClass(cls) -> None:
        app.dependency_overrides.clear()
        Base.metadata.drop_all(bind=cls.engine)
        cls.engine.dispose()

    def setUp(self) -> None:
        Base.metadata.drop_all(bind=self.engine)
        Base.metadata.create_all(bind=self.engine)

    def _register(
        self,
        email: str,
        name: str,
        age: int,
        gender: str,
        lat: float | None = None,
        lng: float | None = None,
    ) -> tuple[dict, str]:
        res = self.client.post(
            "/auth/register",
            json={
                "email": email,
                "password": "strongpassword123",
                "name": name,
                "age": age,
                "gender": gender,
                "interested_in": "everyone",
                "lat": lat,
                "lng": lng,
            },
        )
        self.assertEqual(res.status_code, 201)
        data = res.json()
        return data["user"], data["access_token"]

    def test_discover_filters_and_excludes_swiped(self) -> None:
        # Current user in San Francisco
        me, my_token = self._register("me@example.com", "Me", 28, "man", 37.7749, -122.4194)
        # Nearby Oakland (~13 km away)
        oakland, _ = self._register("oak@example.com", "Oak", 25, "woman", 37.8044, -122.2712)
        # San Jose (~67 km away)
        sj, _ = self._register("sj@example.com", "SJ", 31, "woman", 37.3382, -121.8863)
        # Nearby man
        sf_man, _ = self._register("man@example.com", "Man", 26, "man", 37.7849, -122.4094)

        headers = {"Authorization": f"Bearer {my_token}"}

        # Unfiltered excludes self
        all_res = self.client.get("/discover", headers=headers)
        self.assertEqual(all_res.status_code, 200)
        self.assertEqual({u["id"] for u in all_res.json()}, {oakland["id"], sj["id"], sf_man["id"]})

        # Filter by gender + age + max_distance_km=25
        filtered = self.client.get(
            "/discover",
            headers=headers,
            params={"gender": "Woman", "min_age": 24, "max_age": 28, "max_distance_km": 25},
        )
        self.assertEqual(filtered.status_code, 200)
        items = filtered.json()
        self.assertEqual(len(items), 1)
        self.assertEqual(items[0]["id"], oakland["id"])
        self.assertLess(items[0]["distance_km"], 25)

        # Invalid age range
        bad_age = self.client.get(
            "/discover", headers=headers, params={"min_age": 35, "max_age": 25}
        )
        self.assertEqual(bad_age.status_code, 422)

        # Swipe on oakland -> should no longer appear in /discover
        swipe = self.client.post(
            "/swipe",
            headers=headers,
            json={"target_id": oakland["id"], "direction": "dislike"},
        )
        self.assertEqual(swipe.status_code, 200)
        self.assertEqual(swipe.json(), {"matched": False, "user": None})

        after_swipe = self.client.get("/discover", headers=headers)
        self.assertEqual({u["id"] for u in after_swipe.json()}, {sj["id"], sf_man["id"]})

    def test_discover_distance_requires_user_location(self) -> None:
        _, token = self._register("noloc@example.com", "NoLoc", 25, "woman")
        res = self.client.get(
            "/discover",
            headers={"Authorization": f"Bearer {token}"},
            params={"max_distance_km": 10},
        )
        self.assertEqual(res.status_code, 400)

    def test_mutual_like_creates_match_and_lists_in_matches(self) -> None:
        alice, alice_token = self._register("alice@example.com", "Alice", 26, "woman")
        bob, bob_token = self._register("bob@example.com", "Bob", 27, "man")

        alice_headers = {"Authorization": f"Bearer {alice_token}"}
        bob_headers = {"Authorization": f"Bearer {bob_token}"}

        # Alice likes Bob -> not matched yet
        s1 = self.client.post(
            "/swipe",
            headers=alice_headers,
            json={"target_id": bob["id"], "direction": "like"},
        )
        self.assertEqual(s1.status_code, 200)
        self.assertEqual(s1.json(), {"matched": False, "user": None})

        # Bob likes Alice -> mutual match!
        s2 = self.client.post(
            "/swipe",
            headers=bob_headers,
            json={"target_id": alice["id"], "direction": "like"},
        )
        self.assertEqual(s2.status_code, 200)
        s2_data = s2.json()
        self.assertTrue(s2_data["matched"])
        self.assertEqual(s2_data["user"]["id"], alice["id"])

        # Both see the match in GET /matches
        alice_matches = self.client.get("/matches", headers=alice_headers)
        self.assertEqual(alice_matches.status_code, 200)
        self.assertEqual(len(alice_matches.json()), 1)
        self.assertEqual(alice_matches.json()[0]["user"]["id"], bob["id"])

        bob_matches = self.client.get("/matches", headers=bob_headers)
        self.assertEqual(bob_matches.status_code, 200)
        self.assertEqual(len(bob_matches.json()), 1)
        self.assertEqual(bob_matches.json()[0]["user"]["id"], alice["id"])

    def test_swipe_edge_cases(self) -> None:
        alice, alice_token = self._register("alice@example.com", "Alice", 26, "woman")
        bob, _ = self._register("bob@example.com", "Bob", 27, "man")
        headers = {"Authorization": f"Bearer {alice_token}"}

        # Self swipe
        self_swipe = self.client.post(
            "/swipe", headers=headers, json={"target_id": alice["id"], "direction": "like"}
        )
        self.assertEqual(self_swipe.status_code, 400)

        # Missing target
        missing = self.client.post(
            "/swipe", headers=headers, json={"target_id": 9999, "direction": "like"}
        )
        self.assertEqual(missing.status_code, 404)

        # Duplicate swipe
        first = self.client.post(
            "/swipe", headers=headers, json={"target_id": bob["id"], "direction": "like"}
        )
        self.assertEqual(first.status_code, 200)
        dup = self.client.post(
            "/swipe", headers=headers, json={"target_id": bob["id"], "direction": "dislike"}
        )
        self.assertEqual(dup.status_code, 409)

    def test_dislike_after_reciprocal_like_does_not_match(self) -> None:
        alice, alice_token = self._register("alice@example.com", "Alice", 26, "woman")
        bob, bob_token = self._register("bob@example.com", "Bob", 27, "man")

        # Alice likes Bob
        res1 = self.client.post(
            "/swipe",
            headers={"Authorization": f"Bearer {alice_token}"},
            json={"target_id": bob["id"], "direction": "like"},
        )
        self.assertEqual(res1.status_code, 200)
        self.assertFalse(res1.json()["matched"])

        # Bob dislikes Alice -> no match
        res2 = self.client.post(
            "/swipe",
            headers={"Authorization": f"Bearer {bob_token}"},
            json={"target_id": alice["id"], "direction": "dislike"},
        )
        self.assertEqual(res2.status_code, 200)
        self.assertEqual(res2.json(), {"matched": False, "user": None})

        alice_matches = self.client.get(
            "/matches", headers={"Authorization": f"Bearer {alice_token}"}
        )
        self.assertEqual(alice_matches.status_code, 200)
        self.assertEqual(alice_matches.json(), [])


if __name__ == "__main__":
    unittest.main()
