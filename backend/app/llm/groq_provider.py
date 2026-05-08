import asyncio
import httpx
from app.llm.base import LLMProvider
from app.core.config import settings

MAX_RETRIES = 3
RETRY_DELAY = 2.0


class GroqProvider(LLMProvider):
    BASE_URL = "https://api.groq.com/openai/v1/chat/completions"

    def __init__(self):
        if not settings.GROQ_API_KEY:
            raise ValueError("GROQ_API_KEY is not configured")
        self._api_key = settings.GROQ_API_KEY
        self._model = settings.GROQ_MODEL

    @property
    def name(self) -> str:
        return "groq"

    async def generate(self, prompt: str) -> str:
        headers = {
            "Authorization": f"Bearer {self._api_key}",
            "Content-Type": "application/json",
        }
        payload = {
            "model": self._model,
            "messages": [{"role": "user", "content": prompt}],
            "temperature": 0.3,
            "max_tokens": 4096,
        }

        last_error: Exception | None = None

        for attempt in range(1, MAX_RETRIES + 1):
            try:
                async with httpx.AsyncClient(timeout=60.0) as client:
                    resp = await client.post(self.BASE_URL, headers=headers, json=payload)
                    resp.raise_for_status()
                    data = resp.json()
                    return data["choices"][0]["message"]["content"]
            except httpx.ConnectError as e:
                last_error = e
                if attempt < MAX_RETRIES:
                    await asyncio.sleep(RETRY_DELAY * attempt)
                    continue
            except httpx.TimeoutException as e:
                last_error = e
                if attempt < MAX_RETRIES:
                    await asyncio.sleep(RETRY_DELAY)
                    continue
            except httpx.HTTPStatusError as e:
                # 4xx errors won't recover on retry
                raise RuntimeError(
                    f"Groq API error {e.response.status_code}: {e.response.text}"
                ) from e

        raise RuntimeError(
            f"Groq unreachable after {MAX_RETRIES} attempts. "
            "Check your internet connection or try the Demo provider. "
            f"Last error: {last_error}"
        )
