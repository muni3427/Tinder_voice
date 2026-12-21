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


class AuthAndUsersEndpointTests(unittest.TestCase):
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

    def _register_payload(self, email: str = "alex@example.com") -> dict:
        return {
            "email": email,
            "password": "strongpassword123",
            "name": "Alex",
            "age": 27,
            "gender": "non-binary",
            "bio": "Coffee and hiking",
            "interested_in": "everyone",
            "photo_url": "https://example.com/alex.jpg",
            "lat": 37.7749,
            "lng": -122.4194,
        }

    def test_register_success_and_duplicate_email(self) -> None:
        res = self.client.post("/auth/register", json=self._register_payload("Alex@Example.com"))
        self.assertEqual(res.status_code, 201)
        data = res.json()
        self.assertIn("access_token", data)
        self.assertEqual(data["token_type"], "bearer")
        self.assertEqual(data["user"]["email"], "alex@example.com")
        self.assertNotIn("password_hash", data["user"])

        dup = self.client.post("/auth/register", json=self._register_payload("alex@example.com"))
        self.assertEqual(dup.status_code, 409)

    def test_register_validation_errors(self) -> None:
        bad_payload = self._register_payload()
        bad_payload["age"] = 16
        bad_payload["password"] = "short"
        bad_payload["email"] = "not-an-email"
        res = self.client.post("/auth/register", json=bad_payload)
        self.assertEqual(res.status_code, 422)

    def test_login_success_and_failures(self) -> None:
        self.client.post("/auth/register", json=self._register_payload())

        ok = self.client.post(
            "/auth/login",
            json={"email": "alex@example.com", "password": "strongpassword123"},
        )
        self.assertEqual(ok.status_code, 200)
        self.assertIn("access_token", ok.json())

        wrong_pw = self.client.post(
            "/auth/login",
            json={"email": "alex@example.com", "password": "wrongpassword"},
        )
        self.assertEqual(wrong_pw.status_code, 401)

        unknown = self.client.post(
            "/auth/login",
            json={"email": "nobody@example.com", "password": "strongpassword123"},
        )
        self.assertEqual(unknown.status_code, 401)

    def test_users_me_auth_protection(self) -> None:
        no_auth = self.client.get("/users/me")
        self.assertEqual(no_auth.status_code, 401)

        bad_auth = self.client.get(
            "/users/me", headers={"Authorization": "Bearer invalid.jwt.token"}
        )
        self.assertEqual(bad_auth.status_code, 401)

    def test_get_and_put_users_me(self) -> None:
        reg = self.client.post("/auth/register", json=self._register_payload())
        token = reg.json()["access_token"]
        headers = {"Authorization": f"Bearer {token}"}

        me = self.client.get("/users/me", headers=headers)
        self.assertEqual(me.status_code, 200)
        self.assertEqual(me.json()["name"], "Alex")

        updated = self.client.put(
            "/users/me",
            headers=headers,
            json={
                "name": "Alex Rivera",
                "age": 28,
                "gender": "woman",
                "bio": "Updated bio",
                "interested_in": "men",
                "lat": 40.7128,
                "lng": -74.006,
            },
        )
        self.assertEqual(updated.status_code, 200)
        body = updated.json()
        self.assertEqual(body["name"], "Alex Rivera")
        self.assertEqual(body["age"], 28)
        self.assertEqual(body["gender"], "woman")
        self.assertEqual(body["bio"], "Updated bio")
        self.assertEqual(body["interested_in"], "men")
        self.assertAlmostEqual(body["lat"], 40.7128)
        self.assertAlmostEqual(body["lng"], -74.006)

        bad_null = self.client.put("/users/me", headers=headers, json={"name": None})
        self.assertEqual(bad_null.status_code, 422)

        bad_geo = self.client.put("/users/me", headers=headers, json={"lat": 95.0})
        self.assertEqual(bad_geo.status_code, 422)


if __name__ == "__main__":
    unittest.main()
