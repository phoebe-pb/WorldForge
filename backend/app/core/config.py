from pydantic_settings import BaseSettings, SettingsConfigDict


class Settings(BaseSettings):
    app_name: str = "Worldbuilding Platform"
    environment: str = "development"
    database_url: str = "sqlite:///./worldbuilding.db"
    secret_key: str = "change-me-before-production"
    access_token_expire_minutes: int = 1440
    frontend_origin: str = "http://localhost:5173"
    storage_backend: str = "json"
    json_store_path: str = "data/dev_store.json"
    openai_api_key: str | None = None
    llm_model: str = "gpt-4o-mini"
    llm_temperature: float = 0.4

    model_config = SettingsConfigDict(env_file=".env", env_file_encoding="utf-8")


settings = Settings()
