from app.llm.base import LLMProvider
from app.core.config import settings


def get_provider(provider_name: str | None = None) -> LLMProvider:
    name = (provider_name or settings.DEFAULT_LLM_PROVIDER).lower()

    if name == "demo":
        from app.llm.demo_provider import DemoProvider
        return DemoProvider()
    elif name == "groq":
        from app.llm.groq_provider import GroqProvider
        return GroqProvider()
    elif name == "ollama":
        from app.llm.ollama_provider import OllamaProvider
        return OllamaProvider()
    elif name == "huggingface":
        from app.llm.huggingface_provider import HuggingFaceProvider
        return HuggingFaceProvider()
    else:
        raise ValueError(f"Unknown LLM provider: {name}. Choose from: groq, ollama, huggingface, demo")
