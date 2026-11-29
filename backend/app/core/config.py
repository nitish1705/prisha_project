from typing import List, Union, Optional
from pydantic import AnyHttpUrl, field_validator
from pydantic_settings import BaseSettings, SettingsConfigDict
import os

class Settings(BaseSettings):
    PROJECT_NAME: str = "Explainable Missingness-Aware Sepsis Prediction API"
    VERSION: str = "1.0.0"
    API_V1_STR: str = "/api"
    ENVIRONMENT: str = "development"
    DEBUG: bool = True
    APP_PORT: int = 8000
    APP_HOST: str = "0.0.0.0"

    # Security
    JWT_SECRET: str = "supersecret_dev_jwt_key_change_in_production_sepsis_2026"
    JWT_ALGORITHM: str = "HS256"
    ACCESS_TOKEN_EXPIRE_MINUTES: int = 480

    # CORS
    CORS_ORIGINS: str = "http://localhost:5173,http://localhost:3000,http://127.0.0.1:5173,http://localhost:5174,http://localhost:5175,http://localhost:5176,http://127.0.0.1:3000,http://127.0.0.1:5174"

    @property
    def cors_origins_list(self) -> List[str]:
        if isinstance(self.CORS_ORIGINS, str):
            return [origin.strip() for origin in self.CORS_ORIGINS.split(",") if origin.strip()]
        return self.CORS_ORIGINS

    # Database
    DATABASE_URL: str = "postgresql://postgres:postgres@localhost:5432/sepsis_db"
    SQLITE_FALLBACK_URL: str = "sqlite:///./sepsis_local.db"

    # ML Artifacts
    MODEL_PATH: str = os.path.join(os.path.dirname(__file__), "../../../artifacts/best_model.pt")
    CALIBRATION_PATH: str = os.path.join(os.path.dirname(__file__), "../../../artifacts/calibrator.pkl")
    PREPROCESSOR_PATH: str = os.path.join(os.path.dirname(__file__), "../../../artifacts/preprocessor.pkl")
    DEVICE: str = "cpu"

    # Dataset path
    DATASET_PATH: str = "/Users/prishakerinmercyd/Downloads/archive-3"

    # Email Alert Trigger Configuration
    SMTP_HOST: Optional[str] = None
    SMTP_PORT: int = 587
    SMTP_USER: Optional[str] = None
    SMTP_PASSWORD: Optional[str] = None
    SMTP_TLS: bool = True
    ALERT_EMAIL_FROM: str = "alerts@sepsis-hospital.org"
    ALERT_DEFAULT_RECIPIENT: str = "alex@sepsis.org"
    HIGH_RISK_EMAIL_ALERT_THRESHOLD: float = 0.70

    model_config = SettingsConfigDict(
        env_file=".env",
        env_file_encoding="utf-8",
        extra="ignore"
    )

settings = Settings()
