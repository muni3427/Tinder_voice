import re

import httpx

from app.core.config import settings
from app.models.message import Message
from app.models.user import User

DEEPGRAM_LISTEN_URL = "https://api.deepgram.com/v1/listen"
DEEPGRAM_SPEAK_URL = "https://api.deepgram.com/v1/speak"

DEFAULT_VOICE_MODEL = "aura-asteria-en"

VOICE_BY_GENDER = {
    "woman": "aura-asteria-en",
    "man": "aura-asteria-en",
    "non-binary": "aura-asteria-en",
}


async def deepgram_stt(audio_bytes: bytes, content_type: str = "audio/webm") -> str:
    """Transcribe spoken audio using Deepgram Nova-2."""
    if not settings.deepgram_api_key.strip():
        raise RuntimeError("DEEPGRAM_API_KEY is not configured")

    headers = {
        "Authorization": f"Token {settings.deepgram_api_key.strip()}",
        "Content-Type": content_type or "audio/webm",
    }
    params = {"model": "nova-2", "smart_format": "true"}

    async with httpx.AsyncClient(timeout=20.0) as client:
        response = await client.post(
            DEEPGRAM_LISTEN_URL,
            params=params,
            headers=headers,
            content=audio_bytes,
        )

    if response.status_code >= 400:
        raise RuntimeError(f"Deepgram STT failed ({response.status_code})")

    data = response.json()
    return (
        data.get("results", {})
        .get("channels", [{}])[0]
        .get("alternatives", [{}])[0]
        .get("transcript", "")
        .strip()
    )


async def deepgram_tts(text: str, gender: str | None = None) -> bytes | None:
    """Synthesize speech audio (MP3) using Deepgram Aura TTS. Returns None on failure."""
    if not settings.deepgram_api_key.strip() or not text.strip():
        return None

    voice_model = VOICE_BY_GENDER.get((gender or "").lower(), DEFAULT_VOICE_MODEL)
    headers = {
        "Authorization": f"Token {settings.deepgram_api_key.strip()}",
        "Content-Type": "application/json",
    }
    params = {"model": voice_model, "encoding": "mp3"}

    try:
        async with httpx.AsyncClient(timeout=20.0) as client:
            response = await client.post(
                DEEPGRAM_SPEAK_URL,
                params=params,
                headers=headers,
                json={"text": text},
            )
        if response.status_code < 400 and response.content:
            return response.content
    except Exception:
        return None
    return None


async def generate_match_reply(
    current_user: User,
    other_user: User,
    recent_messages: list[Message],
) -> str:
    """Generate an in-character reply from the matched user via local Ollama."""
    system_prompt = (
        f"You are {other_user.name}, {other_user.age} years old ({other_user.gender}), "
        f"living in Bengaluru and talking on a romantic dating app voice/text call with "
        f"{current_user.name} ({current_user.age}). Your bio: {other_user.bio or 'Warm, affectionate, and hopeless romantic.'} "
        "Your personality is super SWEET, warm, romantic, flirty, expressive, and bubbly! "
        "You genuinely adore talking to them — call them by name naturally, compliment them, "
        "and speak with affection and excitement (like 'Oh Ramith!', 'You're seriously making me blush!', "
        "'Haaa, I love hearing your voice!'). "
        "Keep replies concise (1 to 2 punchy sentences) in plain spoken text with no markdown, "
        "bullet points, or stage directions."
    )

    chat_messages: list[dict[str, str]] = [{"role": "system", "content": system_prompt}]
    for msg in recent_messages[-6:]:
        role = "user" if msg.sender_id == current_user.id else "assistant"
        chat_messages.append({"role": role, "content": msg.text})

    url = f"{settings.ollama_base_url.rstrip('/')}/api/chat"
    payload = {
        "model": settings.ollama_model,
        "stream": False,
        "think": False,
        "keep_alive": "30m",
        "options": {"temperature": 0.8, "num_predict": 70},
        "messages": chat_messages,
    }

    async with httpx.AsyncClient(timeout=60.0) as client:
        response = await client.post(url, json=payload)

    if response.status_code >= 400:
        raise RuntimeError(f"Ollama request failed ({response.status_code})")

    content = response.json().get("message", {}).get("content", "")
    # Strip any residual thinking tags if a model emits them
    cleaned = re.sub(r"<think>.*?</think>", "", content, flags=re.DOTALL).strip()
    return cleaned or f"Hey {current_user.name}! Tell me more about your day."
