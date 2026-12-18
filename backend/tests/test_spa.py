"""The built frontend served by the backend (hub/spa.py), for the Docker image (task 20.1)."""

from pathlib import Path

import pytest

from hub.settings import get_settings

INDEX = "<!doctype html><title>Hub</title><div id=root></div>"


@pytest.fixture
def dist(tmp_path: Path, monkeypatch) -> Path:
    folder = tmp_path / "dist"
    (folder / "assets").mkdir(parents=True)
    (folder / "index.html").write_text(INDEX)
    (folder / "assets" / "app.js").write_text("console.log(1)")
    (tmp_path / "secret.txt").write_text("outside")
    monkeypatch.setenv("FRONTEND_DIST", str(folder))
    get_settings.cache_clear()
    return folder


@pytest.mark.parametrize("path", ["/", "/login", "/l/some-token", "/p/lumen/changes/add-export"])
async def test_page_paths_get_the_index(client, dist, path):
    response = await client.get(path)

    assert response.status_code == 200
    assert response.headers["content-type"].startswith("text/html")
    assert response.text == INDEX


async def test_built_files_are_served(client, dist):
    response = await client.get("/assets/app.js")

    assert response.status_code == 200
    assert response.text == "console.log(1)"


async def test_missing_asset_and_files_outside_stay_not_found(client, dist):
    assert (await client.get("/assets/missing.js")).status_code == 404
    response = await client.get("/..%2Fsecret.txt")
    assert "outside" not in response.text


async def test_kit_api_without_version_header_answers_426(client, dist):
    response = await client.get("/api/v1/changes/x")

    assert response.status_code == 426
    assert response.json() == {"minApiVersion": 1}


@pytest.mark.parametrize("path", ["/api/unknown", "/api/v1/nothing/here", "/api/web/nothing"])
async def test_unknown_api_paths_stay_json_404(client, dist, path):
    response = await client.get(path)

    assert response.status_code == 404
    assert response.headers["content-type"].startswith("application/json")


async def test_health_is_not_shadowed(client, dist):
    response = await client.get("/healthz")

    assert response.json() == {"status": "ok"}


async def test_without_a_build_pages_are_not_found(client, tmp_path, monkeypatch):
    monkeypatch.setenv("FRONTEND_DIST", str(tmp_path / "none"))
    get_settings.cache_clear()

    assert (await client.get("/login")).status_code == 404
