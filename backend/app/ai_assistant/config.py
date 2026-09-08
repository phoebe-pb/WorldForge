from pydantic_settings import BaseSettings, SettingsConfigDict
from pydantic import Field


class AISettings(BaseSettings):
    provider: str = "ollama"
    ollama_url: str = "http://127.0.0.1:11434"
    generation_model: str = "qwen3:1.7b"
    embedding_model: str = "embeddinggemma"
    gemini_api_key: str = ""
    gemini_model: str = "gemini-2.5-flash-lite"
    context_chars: int = Field(default=6000, ge=1000, le=16000)
    output_tokens: int = Field(default=400, ge=100, le=1200)
    max_world_chars: int = 500000
    generation_timeout_seconds: int = Field(default=180, ge=1, le=180)
    model_config = SettingsConfigDict(
        env_prefix="AI_", env_file=("../.env", ".env"), extra="ignore"
    )


settings = AISettings()
