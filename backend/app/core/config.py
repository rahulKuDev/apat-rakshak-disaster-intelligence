from typing import List, Optional
from pydantic_settings import BaseSettings, SettingsConfigDict
import logging
from pydantic import AnyHttpUrl, model_validator


class Settings(BaseSettings):
    model_config = SettingsConfigDict(
        env_file=".env",
        env_file_encoding="utf-8",
        extra="ignore",
        case_sensitive=False,
    )

    PROJECT_NAME: str = "Disaster Management System"
    VERSION: str = "1.0.0"
    API_V1_STR: str = "/api/v1"
    ENVIRONMENT: str = "development"

    # Security
    SECRET_KEY: str = "dev_secret_key_change_in_production_1234567890abcdef"
    ALGORITHM: str = "HS256"
    ACCESS_TOKEN_EXPIRE_MINUTES: int = 60 * 24  # 1 day

    # Database
    DATABASE_URL: str = "postgresql+asyncpg://postgres:postgres@localhost:5433/disaster_mgmt"
    SYNC_DATABASE_URL: str = "postgresql+psycopg2://postgres:postgres@localhost:5433/disaster_mgmt"
    
    # Redis
    REDIS_URL: str = "redis://localhost:6379/0"

    # Login brute-force protection
    LOGIN_MAX_FAILURES: int = 5
    LOGIN_LOCKOUT_SECONDS: int = 300

    # Spatial configuration (WGS84)
    DEFAULT_SRID: int = 4326

    # Replay configuration
    REPLAY_SPEED_MULTIPLIER: float = 1.0

    # CORS
    BACKEND_CORS_ORIGINS: List[str] = [
        "http://localhost:3000",
        "http://127.0.0.1:3000",
        "http://localhost:8000",
        "https://localhost",
        "capacitor://localhost",
    ]


    @model_validator(mode="after")
    def _check_secret_key(self):
        """Refuse to start outside development with a weak/default JWT secret."""
        weak = self.SECRET_KEY.startswith("dev_secret_key") or len(self.SECRET_KEY) < 32
        if weak:
            if self.ENVIRONMENT.lower() in ("development", "dev", "test", "testing"):
                logging.getLogger("config").warning(
                    "Using the default development SECRET_KEY. Set a strong SECRET_KEY before any deployment."
                )
            else:
                raise ValueError(
                    "SECRET_KEY is weak or still the default. Set a random value of at least 32 characters "
                    "(e.g. `python -c \"import secrets; print(secrets.token_urlsafe(48))\"`)."
                )
        return self


settings = Settings()
