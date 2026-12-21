import json
from collections import defaultdict

from fastapi import APIRouter, Depends, WebSocket, WebSocketDisconnect, status
from sqlalchemy.orm import Session

from app.core.security import JWTError, decode_access_token
from app.db.session import get_db
from app.models.match import Match
from app.models.message import Message
from app.models.user import User
from app.schemas.message import MessageResponse

router = APIRouter(tags=["chat"])

MAX_MESSAGE_LENGTH = 2000
SIGNAL_TYPES = {"call-offer", "call-answer", "ice-candidate", "call-reject", "call-end"}


class ChatConnectionManager:
    """Tracks active WebSocket connections and user presence grouped by match_id."""

    def __init__(self) -> None:
        self._rooms: dict[int, dict[WebSocket, int]] = defaultdict(dict)

    async def connect(self, match_id: int, websocket: WebSocket, user_id: int) -> None:
        await websocket.accept()
        self._rooms[match_id][websocket] = user_id
        await self.broadcast_presence(match_id)

    def disconnect(self, match_id: int, websocket: WebSocket) -> int | None:
        room = self._rooms.get(match_id)
        if not room:
            return None
        user_id = room.pop(websocket, None)
        if not room:
            self._rooms.pop(match_id, None)
        return user_id

    def online_user_ids(self, match_id: int) -> list[int]:
        room = self._rooms.get(match_id, {})
        return sorted(set(room.values()))

    async def broadcast_presence(self, match_id: int) -> None:
        await self.broadcast(
            match_id,
            {"type": "presence", "online_user_ids": self.online_user_ids(match_id)},
        )

    async def broadcast(
        self, match_id: int, payload: dict, exclude_ws: WebSocket | None = None
    ) -> None:
        room = list(self._rooms.get(match_id, {}).keys())
        for connection in room:
            if connection is exclude_ws:
                continue
            try:
                await connection.send_json(payload)
            except Exception:
                self.disconnect(match_id, connection)


manager = ChatConnectionManager()


def _extract_ws_token(websocket: WebSocket) -> str | None:
    """Extract JWT from ?token= query param or Authorization: Bearer header."""
    token = websocket.query_params.get("token")
    if token:
        return token.strip()

    auth_header = websocket.headers.get("authorization")
    if auth_header:
        parts = auth_header.split(" ", 1)
        if len(parts) == 2 and parts[0].lower() == "bearer":
            return parts[1].strip()
    return None


def _parse_message_text(raw_data: str) -> str | None:
    """Accept either JSON {'text': '...'} or plain text; return stripped text or None."""
    text = raw_data
    try:
        parsed = json.loads(raw_data)
        if isinstance(parsed, dict):
            value = parsed.get("text")
            if not isinstance(value, str):
                return None
            text = value
    except json.JSONDecodeError:
        pass

    cleaned = text.strip()
    if not cleaned or len(cleaned) > MAX_MESSAGE_LENGTH:
        return None
    return cleaned


@router.websocket("/ws/chat/{match_id}")
async def websocket_chat(
    websocket: WebSocket,
    match_id: int,
    db: Session = Depends(get_db),
) -> None:
    """Authenticate via JWT, verify match membership, persist and broadcast messages."""
    token = _extract_ws_token(websocket)
    if not token:
        await websocket.close(code=status.WS_1008_POLICY_VIOLATION)
        return

    try:
        payload = decode_access_token(token)
        user_id = int(payload.get("sub"))
    except (JWTError, TypeError, ValueError):
        await websocket.close(code=status.WS_1008_POLICY_VIOLATION)
        return

    user = db.get(User, user_id)
    match = db.get(Match, match_id)
    if user is None or match is None or user.id not in (match.user_a, match.user_b):
        await websocket.close(code=status.WS_1008_POLICY_VIOLATION)
        return

    await manager.connect(match_id, websocket, user.id)
    try:
        while True:
            raw_data = await websocket.receive_text()

            try:
                parsed = json.loads(raw_data)
            except json.JSONDecodeError:
                parsed = None

            if isinstance(parsed, dict) and parsed.get("type") in SIGNAL_TYPES:
                await manager.broadcast(
                    match_id,
                    {**parsed, "sender_id": user.id},
                    exclude_ws=websocket,
                )
                continue

            if isinstance(parsed, dict) and parsed.get("type") == "typing":
                await manager.broadcast(
                    match_id,
                    {
                        "type": "typing",
                        "user_id": user.id,
                        "is_typing": bool(parsed.get("is_typing")),
                    },
                    exclude_ws=websocket,
                )
                continue

            text = _parse_message_text(raw_data)
            if text is None:
                await websocket.send_json(
                    {"error": f"Message text must be 1-{MAX_MESSAGE_LENGTH} characters"}
                )
                continue

            message = Message(match_id=match_id, sender_id=user.id, text=text)
            db.add(message)
            db.commit()
            db.refresh(message)

            serialized = MessageResponse.model_validate(message).model_dump(mode="json")
            serialized["type"] = "message"
            await manager.broadcast(match_id, serialized)
    except WebSocketDisconnect:
        manager.disconnect(match_id, websocket)
        await manager.broadcast_presence(match_id)
