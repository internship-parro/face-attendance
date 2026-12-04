from pydantic_settings import BaseSettings, SettingsConfigDict


class Settings(BaseSettings):
    model_config = SettingsConfigDict(env_file=".env", extra="ignore")

    database_url: str = "sqlite:///./attendance.db"
    frontend_origin: str = "http://localhost:5173"
    admin_username: str = "admin"
    admin_password: str = "changeme123"
    jwt_secret: str = "change-this-to-a-long-random-secret-key"
    jwt_algorithm: str = "HS256"
    jwt_expire_minutes: int = 480
    cooldown_seconds: int = 60
    match_threshold: float = 0.55


settings = Settings()