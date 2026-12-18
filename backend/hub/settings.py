"""Application settings from the environment (design.md, Configuration).

`DATABASE_URL` wins; when it is unset the URL is composed from DB_HOST, DB_PORT, DB_USER,
DB_PASSWORD and DB_NAME. The git-ignored repository-root `.env.local` is read when present;
real environment variables take precedence over it.
"""

from functools import lru_cache
from pathlib import Path
from urllib.parse import quote

from pydantic import Field
from pydantic_settings import BaseSettings, SettingsConfigDict

REPO_ROOT = Path(__file__).resolve().parents[2]
ENV_FILE = REPO_ROOT / ".env.local"

TEST_DB_NAME = "sdd-hub-test"


class Settings(BaseSettings):
    model_config = SettingsConfigDict(
        env_file=ENV_FILE,
        env_file_encoding="utf-8",
        extra="ignore",
    )

    # Database
    database_url_override: str | None = Field(default=None, validation_alias="DATABASE_URL")
    test_database_url_override: str | None = Field(
        default=None, validation_alias="TEST_DATABASE_URL"
    )
    db_host: str = "db"
    db_port: int = 5432
    db_user: str = "dev"
    db_password: str = ""
    db_name: str = "sdd-hub"

    # Storage, addresses, access
    blob_dir: Path = Path("./data/blobs")
    # The built frontend (`npm run build`), served by the backend (hub/spa.py)
    frontend_dist: Path = REPO_ROOT / "frontend" / "dist"
    hub_base_url: str = "http://localhost:8000"
    admin_email: str = ""
    session_secret: str = "change-me"

    # GitHub OAuth
    github_client_id: str = ""
    github_client_secret: str = ""

    # SMTP
    smtp_host: str = "localhost"
    smtp_port: int = 1025
    smtp_user: str = ""
    smtp_password: str = ""
    smtp_from: str = "Hub <hub@localhost>"

    def _compose(self, db_name: str) -> str:
        auth = quote(self.db_user, safe="")
        if self.db_password:
            auth += ":" + quote(self.db_password, safe="")
        return f"postgresql+psycopg://{auth}@{self.db_host}:{self.db_port}/{db_name}"

    @property
    def database_url(self) -> str:
        return self.database_url_override or self._compose(self.db_name)

    @property
    def test_database_url(self) -> str:
        return self.test_database_url_override or self._compose(TEST_DB_NAME)


@lru_cache
def get_settings() -> Settings:
    return Settings()
