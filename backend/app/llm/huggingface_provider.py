import httpx
from app.llm.base import LLMProvider
from app.core.config import settings


class HuggingFaceProvider(LLMProvider):
    BASE_URL = "https://api-inference.huggingface.co/models"

    def __init__(self):
        if not settings.HUGGINGFACE_API_KEY:
            raise ValueError("HUGGINGFACE_API_KEY is not configured")
        self._api_key = settings.HUGGINGFACE_API_KEY
        self._model = settings.HUGGINGFACE_MODEL

    @property
    def name(self) -> str:
        return "huggingface"

    async def generate(self, prompt: str) -> str:
        url = f"{self.BASE_URL}/{self._model}"
        headers = {"Authorization": f"Bearer {self._api_key}"}
        payload = {
            "inputs": prompt,
            "parameters": {
                "max_new_tokens": 4096,
                "temperature": 0.3,
                "return_full_text": False,
            },
        }
        async with httpx.AsyncClient(timeout=120.0) as client:
            resp = await client.post(url, headers=headers, json=payload)
            resp.raise_for_status()
            data = resp.json()
            if isinstance(data, list) and data:
                return data[0].get("generated_text", "")
            return str(data)
