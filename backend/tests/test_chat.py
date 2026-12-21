import os
import sys
import tempfile
import unittest
from pathlib import Path

os.environ["DATABASE_URL"] = "sqlite://"

from fastapi.testclient import TestClient
from sqlalchemy import create_engine
from sqlalchemy.orm import sessionmaker
from starlette.websockets import WebSocketDisconnect

BACKEND_DIR = Path(__file__).resolve().parents[1]
if str(BACKEND_DIR) not in sys.path:
    sys.path.insert(0, str(BACKEND_DIR))

from app.db.base import Base  # noqa: E402
from app.db.session import get_db  # noqa: E402
from app.main import app  # noqa: E402


class ChatTests(unittest.TestCase):
    @classmethod
    def setUpClass(cls) -> None:
        cls._tmpdir = tempfile.TemporaryDirectory()
        db_path = Path(cls._tmpdir.name) / "test_chat.db"
        cls.engine = create_engine(
            f"sqlite:///{db_path}",
            connect_args={"check_same_thread": False},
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
        cls._tmpdir.cleanup()

    def setUp(self) -> None:
        Base.metadata.drop_all(bind=self.engine)
        Base.metadata.create_all(bind=self.engine)

    def _register(self, email: str, name: str) -> tuple[dict, str]:
        res = self.client.post(
            "/auth/register",
            json={
                "email": email,
                "password": "strongpassword123",
                "name": name,
                "age": 26,
                "gender": "woman",
                "interested_in": "everyone",
            },
        )
        self.assertEqual(res.status_code, 201)
        data = res.json()
        return data["user"], data["access_token"]

    def _create_match(self) -> tuple[int, str, str, dict, dict, str]:
        alice, alice_token = self._register("alice@example.com", "Alice")
        bob, bob_token = self._register("bob@example.com", "Bob")
        _, charlie_token = self._register("charlie@example.com", "Charlie")

        self.client.post(
            "/swipe",
            headers={"Authorization": f"Bearer {alice_token}"},
            json={"target_id": bob["id"], "direction": "like"},
        )
        self.client.post(
            "/swipe",
            headers={"Authorization": f"Bearer {bob_token}"},
            json={"target_id": alice["id"], "direction": "like"},
        )
        matches = self.client.get(
            "/matches", headers={"Authorization": f"Bearer {alice_token}"}
        ).json()
        match_id = matches[0]["id"]
        return match_id, alice_token, bob_token, alice, bob, charlie_token

    def test_ws_chat_auth_and_membership_guards(self) -> None:
        match_id, _, _, _, _, charlie_token = self._create_match()

        # Missing token
        with self.assertRaises(WebSocketDisconnect):
            with self.client.websocket_connect(f"/ws/chat/{match_id}"):
                pass

        # Invalid token
        with self.assertRaises(WebSocketDisconnect):
            with self.client.websocket_connect(f"/ws/chat/{match_id}?token=bad.jwt.token"):
                pass

        # Authenticated user who is NOT in the match
        with self.assertRaises(WebSocketDisconnect):
            with self.client.websocket_connect(f"/ws/chat/{match_id}?token={charlie_token}"):
                pass

        # Non-existent match
        with self.assertRaises(WebSocketDisconnect):
            with self.client.websocket_connect(f"/ws/chat/9999?token={charlie_token}"):
                pass

    def test_ws_chat_broadcast_persists_and_history_endpoint(self) -> None:
        match_id, alice_token, bob_token, alice, bob, charlie_token = self._create_match()

        with self.client.websocket_connect(f"/ws/chat/{match_id}?token={alice_token}") as ws_alice:
            with self.client.websocket_connect(
                f"/ws/chat/{match_id}",
                headers={"Authorization": f"Bearer {bob_token}"},
            ) as ws_bob:
                ws_alice.send_json({"text": "Hey Bob!"})
                msg1_alice = ws_alice.receive_json()
                msg1_bob = ws_bob.receive_json()
                self.assertEqual(msg1_alice["text"], "Hey Bob!")
                self.assertEqual(msg1_bob["text"], "Hey Bob!")
                self.assertEqual(msg1_bob["sender_id"], alice["id"])

                ws_bob.send_text("Hi Alice!")
                msg2_alice = ws_alice.receive_json()
                msg2_bob = ws_bob.receive_json()
                self.assertEqual(msg2_alice["text"], "Hi Alice!")
                self.assertEqual(msg2_alice["sender_id"], bob["id"])
                self.assertEqual(msg2_bob["id"], msg2_alice["id"])

        # History endpoint returns both persisted messages in order
        history = self.client.get(
            f"/matches/{match_id}/messages",
            headers={"Authorization": f"Bearer {alice_token}"},
        )
        self.assertEqual(history.status_code, 200)
        items = history.json()
        self.assertEqual(len(items), 2)
        self.assertEqual([m["text"] for m in items], ["Hey Bob!", "Hi Alice!"])

        # Non-participant cannot read history
        forbidden = self.client.get(
            f"/matches/{match_id}/messages",
            headers={"Authorization": f"Bearer {charlie_token}"},
        )
        self.assertEqual(forbidden.status_code, 403)

        # Missing match returns 404
        missing = self.client.get(
            "/matches/9999/messages",
            headers={"Authorization": f"Bearer {alice_token}"},
        )
        self.assertEqual(missing.status_code, 404)


if __name__ == "__main__":
    unittest.main()
