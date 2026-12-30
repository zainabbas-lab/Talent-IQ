from pathlib import Path
from pydantic import SecretStr

from pydantic_settings import BaseSettings, SettingsConfigDict

ENV_FILE = Path(__file__).resolve().parents[2] / ".env"


class Settings(BaseSettings):
    groq_api_key: SecretStr = SecretStr("")
    groq_model: str = "openai/gpt-oss-20b"
    groq_max_input_chars: int = 8000
    groq_max_completion_tokens: int = 1200
    groq_min_request_interval: float = 1.5
    app_name: str = "TalentIQ API"
    environment: str = "development"
    cors_origins: list[str] = ["http://localhost:5173"]
    database_url: str
    smtp_host: str = ""
    smtp_port: int = 587
    smtp_user: str = ""
    smtp_password: str = ""
    smtp_from: str = ""
    auto_shortlist_threshold: int = 80

    model_config = SettingsConfigDict(env_file=ENV_FILE, env_file_encoding="utf-8", extra="ignore")


settings = Settings()

