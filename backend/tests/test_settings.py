from pathlib import Path

import pytest

from hub.settings import Settings

DB_VARS = ["DATABASE_URL", "DB_HOST", "DB_PORT", "DB_USER", "DB_PASSWORD", "DB_NAME"]


@pytest.fixture
def clean_env(monkeypatch):
    for name in DB_VARS:
        monkeypatch.delenv(name, raising=False)
    return monkeypatch


def test_database_url_wins(clean_env):
    clean_env.setenv("DATABASE_URL", "postgresql+psycopg://u:p@h:1/x")
    clean_env.setenv("DB_HOST", "other")

    settings = Settings(_env_file=None)

    assert settings.database_url == "postgresql+psycopg://u:p@h:1/x"


def test_database_url_composed_from_parts(clean_env):
    clean_env.setenv("DB_HOST", "pg")
    clean_env.setenv("DB_PORT", "6543")
    clean_env.setenv("DB_USER", "me")
    clean_env.setenv("DB_PASSWORD", "s3cr/et")
    clean_env.setenv("DB_NAME", "sdd-hub")

    settings = Settings(_env_file=None)

    assert settings.database_url == "postgresql+psycopg://me:s3cr%2Fet@pg:6543/sdd-hub"


def test_database_url_defaults(clean_env):
    settings = Settings(_env_file=None)

    assert settings.database_url == "postgresql+psycopg://dev@db:5432/sdd-hub"


def test_env_file_is_read(clean_env, tmp_path: Path):
    env_file = tmp_path / ".env.local"
    env_file.write_text("DB_PASSWORD=fromfile\n")

    settings = Settings(_env_file=env_file)

    assert settings.database_url == "postgresql+psycopg://dev:fromfile@db:5432/sdd-hub"


def test_test_database_url_uses_test_database(clean_env):
    clean_env.delenv("TEST_DATABASE_URL", raising=False)
    clean_env.setenv("DB_PASSWORD", "pw")

    settings = Settings(_env_file=None)

    assert settings.test_database_url == "postgresql+psycopg://dev:pw@db:5432/sdd-hub-test"


def test_test_database_url_wins(clean_env):
    clean_env.setenv("TEST_DATABASE_URL", "postgresql+psycopg://t@t/t")

    settings = Settings(_env_file=None)

    assert settings.test_database_url == "postgresql+psycopg://t@t/t"
