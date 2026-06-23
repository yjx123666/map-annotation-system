"""应用配置"""

from pydantic_settings import BaseSettings


class Settings(BaseSettings):
    APP_NAME: str = "地图标注系统 API"
    APP_VERSION: str = "1.0.0"
    DEBUG: bool = True

    # SQLite（零配置，开发用）
    DATABASE_URL: str = "sqlite:///./map_annotations.db"

    # CORS
    CORS_ORIGINS: list[str] = ["http://localhost:5173", "http://localhost:5174"]

    class Config:
        env_file = "backend/.env"
        env_file_encoding = "utf-8"


settings = Settings()
