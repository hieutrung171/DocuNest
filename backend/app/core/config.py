from pathlib import Path
from pydantic import field_validator
from pydantic_settings import BaseSettings, SettingsConfigDict


BACKEND_DIR = Path(__file__).resolve().parents[2]


class Settings(BaseSettings):
    database_url: str
    secret_key: str = "your-super-secret-jwt-key-replace-in-production"
    jwt_secret: str | None = None
    algorithm: str = "HS256"
    jwt_algorithm: str = "HS256"
    access_token_expire_minutes: int = 1440
    gemini_api_key: str | None = None
    gemini_model: str = "gemini-3.1-flash-lite"
    smtp_host: str | None = None
    smtp_port: int = 587
    smtp_user: str | None = None
    smtp_password: str | None = None
    smtp_from_email: str | None = None
    resend_api_key: str | None = None
    resend_from_email: str | None = None
    google_client_id: str | None = None
    google_client_secret: str | None = None
    google_redirect_uri: str = "http://localhost:8000/auth/google/callback"
    render_external_url: str | None = None
    frontend_url: str = "http://localhost:3000"
    cors_origins: str = (
        "http://localhost:3000,"
        "http://127.0.0.1:3000,"
        "https://docunest.id.vn,"
        "https://www.docunest.id.vn,"
        "https://docunest-one.vercel.app"
    )
    upload_dir: Path = BACKEND_DIR / "uploads"
    chroma_db_dir: Path = BACKEND_DIR / "chroma_db"

    @field_validator("database_url", mode="before")
    @classmethod
    def normalize_database_url(cls, value: str) -> str:
        if isinstance(value, str):
            if value.startswith("postgres://"):
                return "postgresql+psycopg://" + value[len("postgres://") :]
            if value.startswith("postgresql://"):
                return "postgresql+psycopg://" + value[len("postgresql://") :]
        return value

    @field_validator("upload_dir", "chroma_db_dir", mode="after")
    @classmethod
    def resolve_relative_paths(cls, value: Path) -> Path:
        if not value.is_absolute():
            return (BACKEND_DIR / value).resolve()
        return value

    @property
    def cors_origin_list(self) -> list[str]:
        origins = [o.strip().rstrip("/") for o in self.cors_origins.split(",") if o.strip()]
        fe = self.frontend_url.strip().rstrip("/")
        if fe and fe not in origins:
            origins.append(fe)
        return origins

    @property
    def effective_google_redirect_uri(self) -> str:
        uri = (self.google_redirect_uri or "").strip()
        render_url = (self.render_external_url or "").strip().rstrip("/")
        if render_url and (
            not uri
            or uri.startswith("http://localhost")
            or uri.startswith("http://127.0.0.1")
        ):
            return f"{render_url}/auth/google/callback"
        return uri

    @property
    def effective_jwt_secret(self) -> str:
        return self.jwt_secret or self.secret_key

    @property
    def effective_algorithm(self) -> str:
        return self.algorithm or self.jwt_algorithm

    model_config = SettingsConfigDict(
        env_file=BACKEND_DIR / ".env",
        extra="ignore",
    )


settings = Settings()
